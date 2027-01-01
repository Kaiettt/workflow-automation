import { Inject, OnModuleInit, Optional } from '@nestjs/common';
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { PAYMENT_ORDER_REPOSITORY } from '../../domain/repositories';
import type { PaymentOrderRepository } from '../../domain/repositories';
import { SubscriptionLifecycleService } from '@app/subscription';
import { NotificationType } from '@app/notifications/domain/notification.types';
import { NotificationWriter } from '@app/notifications/application/ports/notification-writer.port';

export const BILLING_MAINTENANCE_QUEUE = 'billing-maintenance';

function isPaymentCompletedPayload(
  value: unknown,
): value is { userId: string; planId: string; orderCode: string } {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'userId' in value &&
    'planId' in value &&
    'orderCode' in value &&
    typeof value.userId === 'string' &&
    typeof value.planId === 'string' &&
    typeof value.orderCode === 'string'
  );
}

function isEventJobData(value: unknown): value is { eventId: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'eventId' in value &&
    typeof value.eventId === 'string'
  );
}

@Processor(BILLING_MAINTENANCE_QUEUE, { drainDelay: 30 })
export class BillingMaintenanceProcessor
  extends WorkerHost
  implements OnModuleInit
{
  constructor(
    @InjectQueue(BILLING_MAINTENANCE_QUEUE) private readonly queue: Queue,
    @Inject(PAYMENT_ORDER_REPOSITORY)
    private readonly paymentOrders: PaymentOrderRepository,
    private readonly subscriptionLifecycle: SubscriptionLifecycleService,
    @Optional()
    @Inject(NotificationWriter)
    private readonly notifications?: NotificationWriter,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      'billing-maintenance-hourly',
      { every: 60 * 60 * 1000 },
      { name: 'run', data: {} },
    );
  }

  async process(job: Job): Promise<void> {
    const data: unknown = job.data;
    const eventId = isEventJobData(data) ? data.eventId : null;
    const events = eventId
      ? [
          await this.paymentOrders.findUnprocessedOutboxEventById(eventId),
        ].filter((event) => event !== null)
      : await this.paymentOrders.findUnprocessedOutboxEvents(100);
    for (const event of events) {
      if (event.eventType !== 'PaymentCompletedEvent') {
        throw new Error(`Unsupported billing outbox event: ${event.eventType}`);
      }
      if (!isPaymentCompletedPayload(event.payload)) {
        throw new Error(
          `Invalid payment completion event payload: ${event.id}`,
        );
      }

      await this.subscriptionLifecycle.handlePaymentCompleted(event.payload);
      await this.notifications?.create({
        userId: event.payload.userId,
        idempotencyKey: `payment:${event.payload.orderCode}:succeeded`,
        type: NotificationType.PAYMENT_SUCCEEDED,
        title: 'Payment successful',
        body: 'Your payment was successful and your subscription is active.',
      });
      await this.paymentOrders.markOutboxEventProcessed(event.id, new Date());
    }

    if (!eventId) {
      await this.subscriptionLifecycle.runScheduledLifecycle();
    }
  }
}

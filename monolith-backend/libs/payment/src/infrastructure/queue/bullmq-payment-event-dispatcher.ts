import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PaymentEventDispatcher } from '../../application/ports/payment-event-dispatcher';
import { BILLING_MAINTENANCE_QUEUE } from './billing-maintenance.processor';

@Injectable()
export class BullMqPaymentEventDispatcher implements PaymentEventDispatcher {
  constructor(
    @InjectQueue(BILLING_MAINTENANCE_QUEUE)
    private readonly billingQueue: Queue,
  ) {}

  async enqueuePaymentCompletedEvent(eventId: string): Promise<void> {
    await this.billingQueue.add(
      'process-event',
      { eventId },
      { jobId: `payment-completed-${eventId}` },
    );
  }
}

import { Job, Queue } from 'bullmq';
import { PaymentOrderRepository } from '@app/payment/domain/repositories';
import { BillingMaintenanceProcessor } from '@app/payment/infrastructure/queue/billing-maintenance.processor';
import { SubscriptionLifecycleService } from '@app/subscription';
import { NotificationType, NotificationWriter } from '@app/notifications';

describe('BillingMaintenanceProcessor', () => {
  let queue: jest.Mocked<Pick<Queue, 'upsertJobScheduler'>>;
  let paymentOrders: jest.Mocked<PaymentOrderRepository>;
  let subscriptionLifecycle: jest.Mocked<SubscriptionLifecycleService>;
  let processor: BillingMaintenanceProcessor;
  let notifications: jest.Mocked<Pick<NotificationWriter, 'create'>>;

  const event = {
    id: 'outbox-123',
    eventType: 'PaymentCompletedEvent',
    payload: { userId: 'user-1', planId: 'plan-1', orderCode: 'order-1' },
  };

  beforeEach(() => {
    queue = { upsertJobScheduler: jest.fn() } as unknown as typeof queue;
    paymentOrders = {
      findUnprocessedOutboxEvents: jest.fn(),
      findUnprocessedOutboxEventById: jest.fn(),
      markOutboxEventProcessed: jest.fn(),
    } as unknown as typeof paymentOrders;
    subscriptionLifecycle = {
      handlePaymentCompleted: jest.fn(),
      runScheduledLifecycle: jest.fn(),
    } as unknown as typeof subscriptionLifecycle;
    notifications = { create: jest.fn().mockResolvedValue(undefined) };
    processor = new BillingMaintenanceProcessor(
      queue as unknown as Queue,
      paymentOrders,
      subscriptionLifecycle,
      notifications,
    );
  });

  it('processes the addressed event before marking it processed', async () => {
    paymentOrders.findUnprocessedOutboxEventById.mockResolvedValue(event);
    const calls: string[] = [];
    subscriptionLifecycle.handlePaymentCompleted.mockImplementation(() => {
      calls.push('fulfill');
      return Promise.resolve();
    });
    paymentOrders.markOutboxEventProcessed.mockImplementation(() => {
      calls.push('mark');
      return Promise.resolve();
    });

    await processor.process({ data: { eventId: event.id } } as Job);

    expect(calls).toEqual(['fulfill', 'mark']);
    expect(subscriptionLifecycle.handlePaymentCompleted).toHaveBeenCalledWith(
      event.payload,
    );
    expect(notifications.create).toHaveBeenCalledWith({
      userId: 'user-1',
      idempotencyKey: 'payment:order-1:succeeded',
      type: NotificationType.PAYMENT_SUCCEEDED,
      title: 'Payment successful',
      body: 'Your payment was successful and your subscription is active.',
    });
    expect(notifications.create.mock.invocationCallOrder[0]).toBeLessThan(
      paymentOrders.markOutboxEventProcessed.mock.invocationCallOrder[0],
    );
    expect(subscriptionLifecycle.runScheduledLifecycle).not.toHaveBeenCalled();
  });

  it('leaves the event unprocessed when fulfillment fails', async () => {
    paymentOrders.findUnprocessedOutboxEventById.mockResolvedValue(event);
    subscriptionLifecycle.handlePaymentCompleted.mockRejectedValue(
      new Error('temporary failure'),
    );

    await expect(
      processor.process({ data: { eventId: event.id } } as Job),
    ).rejects.toThrow('temporary failure');
    expect(paymentOrders.markOutboxEventProcessed).not.toHaveBeenCalled();
  });

  it('recovers pending events and runs scheduled lifecycle on hourly jobs', async () => {
    paymentOrders.findUnprocessedOutboxEvents.mockResolvedValue([event]);

    await processor.process({ data: {} } as Job);

    expect(paymentOrders.findUnprocessedOutboxEvents).toHaveBeenCalledWith(100);
    expect(paymentOrders.markOutboxEventProcessed).toHaveBeenCalledWith(
      event.id,
      expect.any(Date),
    );
    expect(subscriptionLifecycle.runScheduledLifecycle).toHaveBeenCalled();
  });
});

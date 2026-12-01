import { Queue } from 'bullmq';
import { BullMqPaymentEventDispatcher } from '@app/payment/infrastructure/queue/bullmq-payment-event-dispatcher';

describe('BullMqPaymentEventDispatcher', () => {
  it('uses a stable job ID derived from the outbox event ID', async () => {
    const queue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };
    const dispatcher = new BullMqPaymentEventDispatcher(
      queue as unknown as Queue,
    );

    await dispatcher.enqueuePaymentCompletedEvent('outbox-123');

    expect(queue.add).toHaveBeenCalledWith(
      'process-event',
      { eventId: 'outbox-123' },
      { jobId: 'payment-completed-outbox-123' },
    );
  });
});

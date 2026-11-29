export const PAYMENT_EVENT_DISPATCHER = Symbol('PAYMENT_EVENT_DISPATCHER');

export interface PaymentEventDispatcher {
  enqueuePaymentCompletedEvent(eventId: string): Promise<void>;
}

# Design: Payment Outbox Immediate Dispatch

## Architecture

The payment repository remains the owner of payment state and atomically writes `PaymentCompletedEvent` with the pending-to-completed transition. It returns the persisted event ID to the application handler. `HandleVNPayIpnHandler` calls the `PaymentEventDispatcher` application port after the repository transaction commits. The infrastructure adapter adds a `process-event` job to the existing billing maintenance queue, with job ID derived from the outbox UUID. Queue failure is logged and swallowed because the outbox is durable.

`BillingMaintenanceProcessor` handles two job shapes: targeted immediate event processing and the existing scheduled recovery scan. Both use the same event validation, subscription fulfillment, and processed timestamp behavior. The hourly scheduler still performs its recovery scan and lifecycle operations. The application layer depends on BullMQ queue abstraction already used in the module; provider-specific work remains in infrastructure wiring.

## Contracts and test seams

- A successful payment transition returns `{ transitioned, outboxEventId }`; failed transitions have no event ID.
- `PaymentEventDispatcher` isolates application orchestration from BullMQ.
- Immediate queue job: name `process-event`, data `{ eventId }`, stable job ID `payment-completed-${eventId}`.
- Repository adds lookup of one unprocessed event by ID for immediate jobs.
- Queue `add` failures do not alter the committed payment result.
- Fulfillment failures propagate from workers; processed timestamp is written only after fulfillment succeeds.

## Idempotency and recovery

BullMQ's deterministic job ID avoids duplicate immediate jobs for the same outbox row. Event fulfillment remains idempotent through the subscription repository's payment order idempotency key. The hourly scan remains the fallback for missed queue adds and failed/removed jobs.

## Scenarios

See `spec.md` scenarios SCENARIO-POD-01 through SCENARIO-POD-07. Both the IPN and the existing signed browser-return flow use the same conditional settlement handler, which dispatches only after the repository commits completion. Unit seams are the payment command handler, Prisma payment repository, and billing maintenance processor.

# Payment Outbox Immediate Dispatch

## Objective

Process successful payment completion events promptly while retaining the hourly billing maintenance job as durable recovery and subscription lifecycle scheduler.

## Acceptance criteria

- AC-1: A valid successful callback verifies signature and amount, then atomically completes the pending payment and persists its `PaymentCompletedEvent` outbox row.
- AC-2: After that transaction commits, the successful callback path enqueues the outbox event immediately with a stable event-derived job ID, whether settlement was initiated by IPN or the existing signed browser-return flow.
- AC-3: If queue enqueue fails after commit, payment completion and the successful VNPay response remain intact; the unprocessed outbox row remains eligible for hourly recovery.
- AC-4: Duplicate callbacks, invalid signatures, mismatched amounts, and failed payments do not enqueue completion jobs.
- AC-5: Immediate jobs process the addressed outbox event, mark it processed only after fulfillment succeeds, and remain safe under duplicate delivery.
- AC-6: Hourly maintenance continues to process pending outbox rows and scheduled subscription lifecycle operations.

## BDD scenarios

### [SCENARIO-POD-01] Successful IPN commits and dispatches completion
Given a pending order and a valid successful IPN with the matching amount
When the IPN is handled
Then the repository atomically completes the order and persists its completion event
And the event is enqueued immediately using a stable event-derived job ID
And VNPay receives its success response.

### [SCENARIO-POD-02] Successful browser return dispatches committed completion
Given a pending order and a valid successful browser return
When the return is handled through the existing settlement flow
Then the repository atomically completes the order and persists its completion event
And the event is enqueued immediately using a stable event-derived job ID.

### [SCENARIO-POD-03] Queue failure leaves durable completion for recovery
Given a valid successful callback and a committed completion event
When the immediate queue add fails
Then the callback still receives success
And the event stays unprocessed for hourly recovery.

### [SCENARIO-POD-04] Rejected and duplicate callbacks do not dispatch
Given an invalid signature, wrong amount, unsuccessful response, or already-transitioned order
When the callback is handled
Then no immediate completion job is added.

### [SCENARIO-POD-05] Immediate worker processes one durable event
Given an unprocessed supported payment completion event
When its immediate job runs
Then subscription fulfillment completes before the outbox row is marked processed.

### [SCENARIO-POD-06] Hourly maintenance recovers and runs lifecycle work
Given pending outbox events and due subscription lifecycle transitions
When the hourly maintenance job runs
Then it processes pending events and runs scheduled lifecycle operations.

### [SCENARIO-POD-07] Failed fulfillment remains recoverable
Given an unprocessed completion event whose fulfillment fails
When its immediate job runs
Then the failure propagates for BullMQ retry and the event remains unprocessed.

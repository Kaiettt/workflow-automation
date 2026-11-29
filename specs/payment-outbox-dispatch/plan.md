# Plan: Payment Outbox Immediate Dispatch

1. Extend the payment repository transition result to expose the committed outbox event ID.
2. Add regression tests for IPN/return dispatch, no dispatch on rejected transitions, and enqueue failure behavior.
3. Inject the billing queue into the payment handler and enqueue after commit with deterministic job identity.
4. Add targeted event lookup/processing to the billing processor while preserving hourly recovery and lifecycle scheduling.
5. Add processor tests for success ordering, failure recovery, and hourly behavior.
6. Run focused unit tests, lint, type check/build as available; record evidence in `task.md`.

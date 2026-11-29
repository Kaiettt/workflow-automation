# Tasks: Payment Outbox Immediate Dispatch

- [x] T1: Add regression coverage for immediate dispatch after successful IPN/browser return and queue failure.
  - Scenarios: POD-01, POD-02, POD-03, POD-04
  - Layer: unit
  - Red command: `npm run test:unit -- --runInBand test/unit/payment/checkout-and-ipn.spec.ts`
  - Red result: `npx jest --runInBand test/unit/payment/checkout-and-ipn.spec.ts` failed because no immediate job was dispatched and transition results were not represented.
  - Green result: the final focused payment/outbox run passed (22 tests across 4 suites, including billing history).
- [x] T2: Return outbox event identity from the atomic payment transition and enqueue immediate work through an application port.
  - Scenarios: POD-01, POD-03, POD-04
  - Validation: T1 test command
- [x] T3: Add targeted event processing while preserving scheduled recovery behavior.
  - Scenarios: POD-05, POD-06, POD-07
  - Layer: unit
  - Validation: `npx jest --runInBand test/unit/payment/checkout-and-ipn.spec.ts test/unit/payment/billing-maintenance.processor.spec.ts test/unit/payment/bullmq-payment-event-dispatcher.spec.ts test/unit/payment/get-payment-history.query.spec.ts` passed (22 tests across 4 suites).
- [x] T4: Run backend lint, type checking, and build; record actual results.
  - Type check: `npx tsc --noEmit` passed with the outbox implementation.
  - Lint: focused ESLint on the changed outbox files passed.
  - Build: `npx nest build` exited 0 and webpack compiled successfully before the broader billing work was reverted; not rerun after this scope reduction.
  - Regression check: focused payment/outbox suite passed (22 tests across 4 suites).

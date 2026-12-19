# Notifications implementation tasks

- [x] Add persistence model/migration and backend notification module, repository, use cases, HTTP endpoints, and SSE stream.
- [x] Add backend tests for notification idempotency, user-scoped live updates, initial unread/read results, and older read cursor paging.
- [x] Integrate workflow terminal notifications and test SCN-NOT-01 and SCN-NOT-02.
- [x] Integrate payment outbox notifications and test SCN-NOT-03 idempotency/retry behavior.
- [x] Integrate effective subscription plan-change notifications, including paid changes, applied scheduled downgrades, and switching an expired paid subscription to Free.
- [x] Add frontend feature API/hooks/SSE and header UI; test notification read and workflow navigation.
- [x] Verify frontend/backend lint, type checks, and builds; record exact commands/results here.
- [x] Replace notification barrel imports with direct module or contract paths, export the event-publisher port from `NotificationCoreModule`, and verify bundled startup (SCN-NOT-10).

## TDD evidence

Green evidence:

- Backend focused notification, execution, subscription lifecycle, and payment outbox tests: `npx jest test/unit/notifications test/unit/execution/application/workflow-notification.spec.ts test/unit/subscription/subscription-lifecycle.service.spec.ts test/unit/subscription/prisma-subscription-lifecycle.spec.ts test/unit/payment/billing-maintenance.processor.spec.ts --runInBand` — 6 suites, 23 tests passed.
- Notification hub regression after simplifying live fan-out: `npx jest test/unit/notifications --runInBand` — 2 suites, 5 tests passed.
- Frontend notification interaction test: `npx vitest run src/features/notifications/components/NotificationBell.test.tsx --environment jsdom --pool=threads --maxWorkers=2` — 1 test passed (requires execution access for Vite's native resolver in this environment).
- Backend type check: `npx tsc --noEmit --pretty false` — passed.
- Prisma client generation: `npx prisma generate` — passed using the installed local schema engine.
- Frontend lint: `npm run lint` — passed.
- Frontend production build: `npm run build` — passed; Vite reported the existing large JavaScript chunk warning.
- Backend lint: `npm run lint:ci` — passed after formatting and after adding the cursor-page test.
- Backend production build: `npm run build` — returned exit code 0 and webpack compiled successfully; Nest also printed two `spawn EPERM` messages from blocked subprocesses.

The initial failing Red results were not captured before production implementation began, so a complete Red/Green TDD cycle is not claimed.

## Startup regression evidence (SCN-NOT-10)

- Focused DI regression: `npx jest test/unit/notifications/notification-stream.module.spec.ts --runInBand` — 1 suite, 1 test passed. The test compiles `NotificationStreamService` with `NotificationCoreModule` and verifies the event publisher is resolvable.
- Backend type check: `npx tsc --noEmit --pretty false` — passed.
- Backend lint: `npm run lint:ci` — passed.
- Backend production build: `npm run build` — exit code 0; webpack compiled successfully. Nest printed two `spawn EPERM` messages from blocked subprocesses.
- Runtime: `node dist/apps/api/main.js` loaded `AuthModule` and `NotificationsModule`, mapped the notification routes, and reported neither `UndefinedModuleException` nor a notification-provider DI error. Startup then failed during `PrismaModule` initialization with Prisma `P1011` (`Error opening a TLS connection: No credentials are available in the security package`), so a full API listen/HTTP check could not be verified with the current database environment.

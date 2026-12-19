# Notifications design

## Architecture

Add a notifications bounded-context module in the NestJS modular monolith. `NotificationCoreModule` owns persistence, list/read use cases, and the event publisher port; the API-facing `NotificationsModule` adds the authenticated user-scoped SSE controller. Execution, payment, and subscription import only the core module and call its exported writer port. The database is the source of truth; SSE is a best-effort live update channel, and clients reload the persisted list after connecting or reconnecting.

The notification table stores user ID, stable idempotency key, type, title/body, optional route target, read timestamp, and creation timestamp. A unique constraint on user ID plus idempotency key makes producer retries safe. Query indexes support unread-first and cursor-based read pagination. Domain records and repository contracts are framework-independent; Prisma implements the repository in infrastructure, and the user-scoped in-process publisher implements an application port. Live fan-out is process-local, so deployments with multiple API replicas would need a shared event transport.

Execution publishes only terminal completed/failed facts to the notification port after durable execution state is recorded. Payment completion is consumed from the existing billing outbox, with notification creation completed before the outbox is marked processed. Payment fulfillment stores the prior and target plan IDs so an outbox retry can still create the plan-change notification after the subscription update has committed. Scheduled subscription transitions are reported only after their transaction applies; scheduling a downgrade does not emit one. Notification delivery failure must not roll back workflow or subscription state.

The list contract returns all unread items plus enough newest read items to reach 20, and a cursor for older read items. Older read pages contain at most 20 items. Mark-one and mark-all operations are scoped to the authenticated user. SSE validates the session and sends notifications/read-state events only to that user.

## Frontend

Add a notifications feature with typed API functions, TanStack Query hooks, and an SSE hook/client. Mount its bell in authenticated application headers. The dropdown initializes with unread plus the first read batch, loads older read rows as it scrolls, displays empty/loading/error states, supports mark all read, and navigates workflow items to `/workflows/:workflowId` and payment/plan items to `/billing` after marking the item read.

## Test seams

- Application notification port can be mocked by execution, billing, and subscription use cases.
- Prisma repository can be tested against mocked Prisma delegates for idempotency, user scoping, and cursor behavior.
- Controller/service tests cover list limits, read operations, and stream cleanup/access checks.
- Frontend API/query and SSE seams can be mocked; component tests assert bell, count, paging, actions, empty/error states, and navigation.

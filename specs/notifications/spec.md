# Notifications

## Requirements

- Authenticated users receive persistent notifications for workflow execution success or failure, successful payment, and subscription plan changes when they take effect.
- A scheduled downgrade does not notify until the plan transition is applied.
- The application header shows a notification bell and unread count. The list loads all unread notifications and fills remaining slots up to 20 with the newest read notifications. Thus, the initial list can exceed 20 when there are more than 20 unread notifications.
- Older read notifications load in pages of 20 as the user scrolls. Notifications are retained until deleted; this feature does not add deletion.
- Opening an item marks it read and navigates workflow notifications to the workflow and billing notifications to `/billing`. Users can mark all notifications read.
- New notifications and read-state updates are delivered in real time over authenticated SSE.
- Notifications are isolated by user and persisted across reconnects and reloads.
- The API can load `NotificationsModule` with its authentication dependency in the bundled NestJS build.

## Acceptance criteria

- **AC-1:** Terminal successful or failed workflow execution creates one corresponding notification for the workflow owner.
- **AC-2:** Successful payment creates one notification for the paying user; duplicate event delivery does not duplicate it.
- **AC-3:** An effective subscription plan transition creates one notification for that user, including an applied downgrade; merely scheduling a downgrade creates none.
- **AC-4:** A user can list all unread items plus newest read items up to 20, with older read items fetched in pages of 20.
- **AC-5:** Users can mark one notification read by opening it, or mark all their notifications read.
- **AC-6:** Authenticated SSE delivers new notifications and read-state changes only to the owning user.
- **AC-7:** The header displays unread state, supports lazy loading, and routes items to the associated workflow or billing page.
- **AC-8:** Notifications persist across reloads and reconnects and are not automatically expired.
- **AC-9:** Nest's bundled module scanner resolves `NotificationsModule` and its imports without `UndefinedModuleException`.

## BDD scenarios

### SCN-NOT-01 — Workflow execution succeeds

Given a workflow owned by a user completes successfully
When its terminal execution event is handled
Then a success notification is persisted for that owner and delivered over their notification stream

### SCN-NOT-02 — Workflow execution fails

Given a workflow owned by a user fails
When its terminal execution event is handled
Then a failure notification is persisted for that owner and delivered over their notification stream

### SCN-NOT-03 — Payment completes once

Given a payment completion outbox event for a user
When the event is processed more than once
Then one payment-success notification exists for that user

### SCN-NOT-04 — Plan change takes effect

Given a subscription plan transition is applied
When the lifecycle transition completes
Then one plan-change notification is created for the subscriber
And scheduling a future downgrade alone creates no notification

### SCN-NOT-05 — Initial list and older read pages

Given a user has unread and read notifications
When the first page is requested
Then every unread notification is returned with newest read items filling up to 20
And subsequent requests return older read notifications in pages of at most 20

### SCN-NOT-06 — Mark one read and navigate

Given an unread notification links to a workflow or billing
When the user opens it
Then it is marked read and the client navigates to the related route

### SCN-NOT-07 — Mark all read

Given the user has unread notifications
When they choose mark all read
Then all and only their notifications are marked read and the unread count becomes zero

### SCN-NOT-08 — User isolation and live delivery

Given two authenticated users have separate notification streams
When a notification or read-state update is created for one user
Then only that user's stream receives the update

### SCN-NOT-09 — Persistence and reconnect

Given a notification has been created
When the user reloads or reconnects after disconnection
Then it remains available from the persisted list and its current read state is preserved

### SCN-NOT-10 — Bundled API module startup

Given the production API bundle
When Nest scans `NotificationsModule` and its imports
Then Nest resolves the authentication module and completes scanning without `UndefinedModuleException`
And cross-module imports do not load notification modules through the notification barrel

## Traceability

| Acceptance criterion | Scenarios |
|---|---|
| AC-1 | SCN-NOT-01, SCN-NOT-02 |
| AC-2 | SCN-NOT-03 |
| AC-3 | SCN-NOT-04 |
| AC-4 | SCN-NOT-05 |
| AC-5 | SCN-NOT-06, SCN-NOT-07 |
| AC-6 | SCN-NOT-08 |
| AC-7 | SCN-NOT-05, SCN-NOT-06, SCN-NOT-07 |
| AC-8 | SCN-NOT-03, SCN-NOT-08, SCN-NOT-09 |
| AC-9 | SCN-NOT-10 |

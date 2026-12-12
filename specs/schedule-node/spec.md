# Feature Specification: Schedule Node (`trigger.schedule`)

## 1. Overview & Problem Statement

Workflows currently support manual runs (`trigger.manual`) and external event-driven triggers (`webhook.trigger`, `messenger.trigger`). Users also need workflows to run **automatically on a recurring schedule** (e.g. every 15 minutes, daily at 09:00 `Asia/Ho_Chi_Minh`, or every Monday morning) without external webhooks.

The **Schedule Node** (`trigger.schedule`) enables time-based workflow automation using the existing **Publish + Active** lifecycle and **BullMQ** execution pipeline.

---

## 2. Requirements & Constraints

### Functional Requirements
1. **Node Catalog (`trigger.schedule`)**:
   - Registered as a built-in trigger node (`category: TRIGGER`, `NodeKeys.TRIGGER_SCHEDULE = 'trigger.schedule'`).
   - Supports two scheduling modes:
     - `interval`: `intervalValue` (integer >= 1) and `intervalUnit` (`minutes` | `hours` | `days`).
     - `cron`: `cronExpression` (standard 5-field cron) and `timezone` (IANA timezone, default `'UTC'`).
2. **Designer & Publish Validation**:
   - `trigger.schedule` satisfies the workflow trigger requirement (`NO_TRIGGER` check) and reachability checks.
   - Publishing validates schedule config:
     - `interval` mode: `intervalValue` must be a positive integer >= 1 (minimum frequency: 1 minute).
     - `cron` mode: `cronExpression` must be a valid 5-field cron expression whose minimum interval between consecutive ticks is >= 1 minute, and `timezone` must be a valid IANA timezone (or `'UTC'`).
3. **Activation & Version Switching Lifecycle**:
   - Draft workflows and inactive workflows do **not** run on schedule.
   - Activating a published workflow (`POST /api/workflows/:id/activate`) registers a BullMQ Job Scheduler for each `trigger.schedule` node in `workflow.currentVersionId`.
   - Deactivating a workflow (`POST /api/workflows/:id/deactivate`) or deleting a workflow removes all BullMQ Job Schedulers for that workflow.
   - Publishing or restoring a new version while the workflow is Active (`SwitchActiveVersionCommand`) updates the registered schedulers to match the new version (adding/updating new schedule nodes and removing obsolete ones).
   - A workflow may contain multiple `trigger.schedule` nodes (or combine `trigger.schedule` with other triggers); each schedule node is keyed independently by `schedule:${workflowId}:${nodeId}`.
4. **Execution & Payload**:
   - When a scheduled tick fires, the scheduler processor verifies the workflow is still `active` and has a `currentVersionId`, then calls `ExecutionStarter.start()` with:
     - `triggerType: TriggerType.SCHEDULE`
     - `triggeredById: null`
     - `idempotencyKey: schedule:${workflowId}:${versionId}:${nodeId}:${scheduledAtIso}`
     - `triggerItems`: `[{ json: { timestamp, scheduledAt, timezone, mode } }]`
   - **Overlap policy**: New ticks enqueue normally even if an earlier execution is still `QUEUED` or `RUNNING` (`idempotencyKey` still deduplicates retries of the exact same tick).
   - **Manual test runs**: Users can still manually trigger **Run version** on a published version containing `trigger.schedule` (via `PassThroughTriggerExecutor`, which emits default `{ json: {} }` or fallback metadata if no trigger payload was supplied).
5. **Frontend UX**:
   - `trigger.schedule` renders as a `TriggerNode` on the canvas and appears in the node palette under Triggers.
   - Properties panel dynamically shows `intervalValue` + `intervalUnit` when `mode === 'interval'`, or `cronExpression` + `timezone` when `mode === 'cron'`.
   - `VersionDetailPage` / `ExecutionControlBar` displays the active schedule status alongside the manual **Run version** button.
   - `ActiveToggle` shows trigger-neutral pending text (`"Activating…"` / `"Deactivating…"`).

### Constraints & Non-Goals
- **Minimum frequency**: Sub-minute schedules (e.g. every 10 seconds or 6-field cron with seconds) are rejected to protect queue and downstream API capacity.
- **No catch-up backfill**: Missed ticks during server downtime are not backfilled on startup.
- **Out of scope for v1**: Per-node `skipIfRunning` overlap toggle, custom visual cron builder widget (standard text input + validation/description in v1), and one-shot future date scheduling.

---

## 3. Acceptance Criteria

- **AC1**: `trigger.schedule` is present in `node_type_definitions` with `category = TRIGGER` and valid `configSchema`.
- **AC2**: Publishing a workflow with an invalid cron expression, invalid timezone, or sub-minute interval fails with structured `PublishValidationIssue` errors.
- **AC3**: Activating a published workflow with one or more `trigger.schedule` nodes registers BullMQ job schedulers; deactivating or deleting the workflow removes them.
- **AC4**: Publishing/restoring a new version of an active workflow replaces old schedule job schedulers with those of the new version.
- **AC5**: When a scheduled job fires for an active workflow, `ExecutionStarter.start()` creates and enqueues a `SCHEDULE` execution with `{ timestamp, scheduledAt, timezone, mode }` and an idempotency key preventing duplicate runs for the same tick.
- **AC6**: If a scheduled job fires after the workflow was deactivated, no execution is started.
- **AC7**: Users can still manually run a published version containing `trigger.schedule`, and the frontend displays both schedule status and manual run controls.

---

## 4. BDD Scenarios

### SCN-01: Activate workflow with interval schedule
- **Traces to**: AC1, AC3
- **Given** a published workflow with a `trigger.schedule` node (`mode: 'interval'`, `intervalValue: 15`, `intervalUnit: 'minutes'`)
- **When** the owner activates the workflow
- **Then** a BullMQ job scheduler `schedule:<workflowId>:<nodeId>` is upserted with `every: 900000` (15 minutes in ms)
- **And** the workflow's `active` state becomes `true`.

### SCN-02: Activate workflow with cron schedule and timezone
- **Traces to**: AC1, AC3
- **Given** a published workflow with a `trigger.schedule` node (`mode: 'cron'`, `cronExpression: '0 9 * * 1-5'`, `timezone: 'Asia/Ho_Chi_Minh'`)
- **When** the owner activates the workflow
- **Then** a BullMQ job scheduler `schedule:<workflowId>:<nodeId>` is upserted with `pattern: '0 9 * * 1-5'` and `tz: 'Asia/Ho_Chi_Minh'`.

### SCN-03: Deactivate workflow removes schedulers
- **Traces to**: AC3
- **Given** an active workflow with registered schedule job schedulers
- **When** the owner deactivates the workflow
- **Then** all `schedule:<workflowId>:*` job schedulers are removed from BullMQ
- **And** the workflow's `active` state becomes `false`.

### SCN-04: Publish new version updates active workflow schedules
- **Traces to**: AC4
- **Given** an active workflow whose current version has `trigger.schedule` node `sched-1` (every 10 minutes)
- **When** the owner publishes a new version where `sched-1` is changed to every 30 minutes and `sched-2` is added (and `sched-old` is removed)
- **Then** `sched-1` is updated to 30 minutes, `sched-2` is registered, and `sched-old` is removed.

### SCN-05: Validation rejects invalid cron, invalid timezone, or sub-minute interval
- **Traces to**: AC2
- **Given** a workflow draft containing a `trigger.schedule` node
- **When** the draft has `cronExpression: 'invalid cron'`, or `timezone: 'Mars/Olympus'`, or `intervalValue: 0`
- **Then** publishing fails with `BadRequestException` containing `PublishValidationIssue` entries pointing to that `nodeId` and offending `field`.

### SCN-06: Scheduled tick triggers execution with metadata and idempotency
- **Traces to**: AC5
- **Given** an active workflow with `currentVersionId = v1` and `trigger.schedule` node `sched-1`
- **When** the BullMQ scheduler fires for tick `2026-12-05T09:00:00.000Z`
- **Then** `ExecutionStarter.start()` is called with `triggerType: TriggerType.SCHEDULE`, `triggeredById: null`, `idempotencyKey: 'schedule:<workflowId>:v1:sched-1:2026-12-05T09:00:00.000Z'`, and `triggerItems: [{ json: { timestamp, scheduledAt, timezone, mode } }]`.

### SCN-07: Stale tick on deactivated workflow is ignored
- **Traces to**: AC6
- **Given** a workflow whose `active` flag is `false` (or `currentVersionId` is `null`)
- **When** a delayed/stale schedule job for that workflow is processed
- **Then** no execution is created or enqueued.

### SCN-08: Manual run and UI controls on scheduled workflow
- **Traces to**: AC7
- **Given** a published workflow version containing `trigger.schedule`
- **When** the user views the Version Detail page and clicks "Run version"
- **Then** the UI displays the schedule status summary alongside the "Run version" button
- **And** clicking "Run version" executes the workflow with `PassThroughTriggerExecutor` passing downstream items.

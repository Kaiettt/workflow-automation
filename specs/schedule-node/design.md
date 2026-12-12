# Design: Schedule Node (`trigger.schedule`)

## 1. Architecture Fit

The Schedule Node integrates into the existing Modular Monolith without introducing a separate scheduler daemon or polling loop:

1. **Node Library (`libs/node-library` + `prisma/mvp-node-schemas.ts`)**:
   - Define `SCHEDULE_TRIGGER_CONFIG_SCHEMA` in `monolith-backend/prisma/mvp-node-schemas.ts` and seed/upsert `trigger.schedule` with `NodeCategory.TRIGGER` in `seed-mvp.ts` (matching `trigger.manual`).
2. **Designer (`libs/designer`)**:
   - `workflow-validation.util.ts`: `getTriggerNodes()` already includes `category === 'TRIGGER'`. Add schedule config validation (cron syntax, 1-minute minimum frequency, valid IANA timezone) during publish validation (`validateWorkflowDraft` or `CheckPublishTriggersQuery`).
3. **Triggers (`libs/triggers`)**:
   - Extend `ActivationService` to manage **both** package webhook triggers (`PackageRegistry.trigger(...)`) and `trigger.schedule` nodes via a `ScheduleRegistrar` port/service.
   - Update `ActivationService.listen()` so a workflow with `trigger.schedule` nodes succeeds activation even when it has zero webhook triggers.
   - Update `ActivationService.stop()` (and workflow deletion cleanup if applicable) to remove schedule job schedulers.
4. **Execution (`libs/execution`)**:
   - Add `NodeKeys.TRIGGER_SCHEDULE = 'trigger.schedule'` in `execution.constants.ts`.
   - Register `new PassThroughTriggerExecutor(NodeKeys.TRIGGER_SCHEDULE)` in `NODE_EXECUTORS` in `execution.module.ts`.
   - Use BullMQ Job Schedulers (`upsertJobScheduler` / `removeJobScheduler`) on a dedicated `schedules` queue (or `ScheduleQueueModule` backed by the same Redis/BullMQ configuration as `executionQueueImports`).
   - A `ScheduleProcessor` handles fired ticks by loading the workflow, verifying `active === true && currentVersionId !== null`, and calling `ExecutionStarter.start()`.
5. **Frontend (`frontend/src/features/workflow`)**:
   - `Canvas.tsx`: Already maps `nt.category === 'TRIGGER' || nt.key.startsWith('trigger.')` to `TriggerNode`.
   - `ConfigField.tsx`: Existing `EnumField`, `NumberField`, `TextField`, and `x-hideWhen` handle all `trigger.schedule` fields.
   - `VersionDetailPage.tsx` & `ExecutionControlBar.tsx`: Detect `trigger.schedule` nodes to show a schedule status banner while keeping the **Run version** button enabled.
   - `ActiveToggle.tsx`: Use trigger-neutral pending text (`"Activating…"`).

---

## 2. Config Schema & Payload Contract

### Node Config Schema (`trigger.schedule`)
```ts
export const SCHEDULE_TRIGGER_CONFIG_SCHEMA = {
  type: 'object',
  required: ['mode'],
  'x-propertyOrder': [
    'mode',
    'intervalValue',
    'intervalUnit',
    'cronExpression',
    'timezone',
  ],
  properties: {
    mode: {
      type: 'string',
      title: 'Trigger Mode',
      default: 'interval',
      enum: ['interval', 'cron'],
      'x-enumLabels': {
        interval: 'Interval',
        cron: 'Cron Expression',
      },
    },
    intervalValue: {
      type: 'number',
      title: 'Interval',
      default: 15,
      minimum: 1,
      'x-hideWhen': { field: 'mode', in: ['cron'] },
    },
    intervalUnit: {
      type: 'string',
      title: 'Unit',
      default: 'minutes',
      enum: ['minutes', 'hours', 'days'],
      'x-enumLabels': {
        minutes: 'Minutes',
        hours: 'Hours',
        days: 'Days',
      },
      'x-hideWhen': { field: 'mode', in: ['cron'] },
    },
    cronExpression: {
      type: 'string',
      title: 'Cron Expression',
      default: '0 * * * *',
      'x-placeholder': '0 9 * * 1-5',
      description: 'Standard 5-field cron (minute hour day month weekday)',
      'x-hideWhen': { field: 'mode', in: ['interval'] },
    },
    timezone: {
      type: 'string',
      title: 'Timezone',
      default: 'UTC',
      'x-placeholder': 'e.g. Asia/Ho_Chi_Minh or UTC',
      'x-hideWhen': { field: 'mode', in: ['interval'] },
    },
  },
};
```

### Emitted Trigger Item (`$json`)
```json
{
  "timestamp": "2026-12-05T09:00:00.000Z",
  "scheduledAt": "2026-12-05T09:00:00.000Z",
  "timezone": "Asia/Ho_Chi_Minh",
  "mode": "cron"
}
```

---

## 3. BullMQ Job Scheduler Mechanics

- **Scheduler ID**: `schedule:${workflowId}:${nodeId}`
- **Interval conversion**:
  - `minutes`: `intervalValue * 60_000`
  - `hours`: `intervalValue * 3_600_000`
  - `days`: `intervalValue * 86_400_000`
- **Cron conversion**:
  - `{ pattern: cronExpression, tz: timezone || 'UTC' }`
- **Reconciliation on `listen()` / `stop()`**:
  - Query existing schedulers for `workflowId` (via `getJobSchedulers()` filtered by prefix `schedule:${workflowId}:` or tracked in DB/Redis).
  - Upsert schedulers for all `trigger.schedule` nodes in the target version.
  - Remove any `schedule:${workflowId}:*` scheduler whose `nodeId` is no longer in the target version (or all of them on `stop()`).
- **Idempotency key**:
  - `schedule:${workflow.id}:${workflow.currentVersionId}:${job.data.nodeId}:${scheduledAtIso}`
  - Passed to `ExecutionStarter.start()`, which already handles `idempotencyKey` deduplication.

---

## 4. Material Test Seams

1. **Validation unit tests** (`libs/designer`): `validateWorkflowDraft` / schedule validator with valid/invalid cron, invalid timezone, and sub-minute intervals.
2. **Activation & reconciliation unit/integration tests** (`libs/triggers`): `ActivationService` with a mocked/in-memory `ScheduleRegistrar` port verifying upsert/remove on `activate`, `deactivate`, and `switchVersion`.
3. **Schedule processor unit tests** (`libs/execution`): `ScheduleProcessor` verifying active workflow triggers `ExecutionStarter.start()` with `TriggerType.SCHEDULE` + payload + `idempotencyKey`, and inactive workflow is skipped.
4. **Frontend component tests** (`frontend/src/features/workflow`): `ExecutionControlBar` / `ActiveToggle` / `ConfigField` rendering for `trigger.schedule`.

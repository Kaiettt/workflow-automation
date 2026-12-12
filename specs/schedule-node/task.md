# Tasks: Schedule Node (`trigger.schedule`)

## Ordered Task Checklist

- [x] **T1: Catalog & Executor**
  - Add `NodeKeys.TRIGGER_SCHEDULE` to `monolith-backend/libs/execution/src/domain/constants/execution.constants.ts`.
  - Register `PassThroughTriggerExecutor(NodeKeys.TRIGGER_SCHEDULE)` in `monolith-backend/libs/execution/src/execution.module.ts`.
  - Add `SCHEDULE_TRIGGER_CONFIG_SCHEMA` to `monolith-backend/prisma/mvp-node-schemas.ts` and upsert in `seed-mvp.ts`.
  - **Verification**: Unit test (`libs/execution/src/application/executors/pass-through-trigger-executor.spec.ts`) — 2/2 passed.

- [x] **T2: Schedule Config Validation (`libs/designer`)**
  - Implement cron + timezone + interval validation (`libs/shared/src/utils/schedule-config.ts`, rejecting invalid cron, 6-field cron, invalid timezone, and intervals < 1 minute).
  - Integrate into publish validation (`validateWorkflowDraft` in `libs/designer/src/application/utils/workflow-validation.util.ts`).
  - **Verification**: Unit tests (`libs/designer/src/application/utils/workflow-validation.util.spec.ts`) covering SCN-05 — Red (4 failed, 2 passed) → Green (6/6 passed).

- [x] **T3: BullMQ Schedule Queue & Processor (`libs/execution`)**
  - Create `ScheduleRegistrar` port & `BullMqScheduleRegistrar` using BullMQ `upsertJobScheduler`, `getJobSchedulers`, and `removeJobScheduler`.
  - Create `ScheduleProcessor` that checks `workflow.active && workflow.currentVersionId` and calls `ExecutionStarter.start()` with `TriggerType.SCHEDULE`, `{ timestamp, scheduledAt, timezone, mode }`, and `idempotencyKey`.
  - **Verification**: Unit tests (`libs/execution/src/infrastructure/queue/schedule-queue.spec.ts`) covering SCN-06 and SCN-07 — Red (module missing) → Green (4/4 passed).

- [x] **T4: Activation & Version Switching Integration (`libs/triggers`)**
  - Inject `ScheduleRegistrar` into `ActivationService` (and `DeleteWorkflowHandler` for cleanup).
  - Update `listen()` and `stop()` to sync `trigger.schedule` nodes alongside webhook triggers (and allow workflows with only `trigger.schedule` nodes to activate).
  - **Verification**: Unit tests (`libs/triggers/src/application/activation.service.spec.ts`) covering SCN-01–SCN-04 — Red (4 failed, 1 passed) → Green (5/5 passed).

- [x] **T5: Frontend UI (`frontend/src/features/workflow`)**
  - Add `trigger.schedule` sample output to `nodeSampleOutputs.ts`.
  - Update `VersionDetailPage.tsx` and `ExecutionControlBar.tsx` to display schedule status alongside the manual **Run version** button (SCN-08).
  - Update `ActiveToggle.tsx` pending label to `"Activating…"`.
  - **Verification**: Vitest component tests (`ActiveToggle.test.tsx`, `ExecutionControlBar.test.tsx`) — 4/4 passed.

- [x] **T6: Final Checks**
  - Backend: `npm run lint` (passed), `npm run build` (passed), schedule-node unit suites (4 suites, 17/17 passed), `npm run test:unit` (59/64 suites, 628/685 tests passed; 5 HTTP/socket suites failed with `EACCES 127.0.0.1` due to Windows sandbox port binding restriction).
  - Frontend: `npm run lint` (passed), `npm run build` (`tsc -b && vite build`, passed), `npm test` (65/65 files, 221/221 tests passed).

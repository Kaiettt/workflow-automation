# Implementation Plan: Schedule Node (`trigger.schedule`)

## Milestones (Vertical Slices)

### Milestone 1: Node Catalog & Executor Foundation
- Add `NodeKeys.TRIGGER_SCHEDULE = 'trigger.schedule'` in `libs/execution/src/domain/constants/execution.constants.ts`.
- Register `PassThroughTriggerExecutor(NodeKeys.TRIGGER_SCHEDULE)` in `libs/execution/src/execution.module.ts`.
- Define `SCHEDULE_TRIGGER_CONFIG_SCHEMA` in `prisma/mvp-node-schemas.ts` and seed `trigger.schedule` in `prisma/seed-mvp.ts`.

### Milestone 2: Publish Validation (`libs/designer`)
- Add schedule configuration validator (5-field cron syntax, >= 1 minute frequency, valid IANA timezone, `intervalValue >= 1`).
- Wire validator into `validateWorkflowDraft` / publish validation path with unit tests (TDD Red → Green).

### Milestone 3: BullMQ Schedule Registrar & Processor (`libs/execution` & `libs/triggers`)
- Define `ScheduleRegistrarPort` (upsert/remove workflow schedules) and implement `BullMqScheduleRegistrar` using BullMQ `upsertJobScheduler` / `removeJobScheduler`.
- Implement `ScheduleProcessor` to load active workflow + `currentVersionId` and call `ExecutionStarter.start()` with `TriggerType.SCHEDULE`, payload, and `idempotencyKey`.
- Integrate `ScheduleRegistrarPort` into `ActivationService.listen()` and `ActivationService.stop()` (supporting `activate`, `deactivate`, and `switchVersion`), plus workflow deletion cleanup.

### Milestone 4: Frontend Workflow UI (`frontend/src/features/workflow`)
- Add `trigger.schedule` sample output in `nodeSampleOutputs.ts`.
- Update `VersionDetailPage.tsx` and `ExecutionControlBar.tsx` to show schedule status banner while keeping **Run version** enabled.
- Update `ActiveToggle.tsx` pending text to `"Activating…"` / `"Deactivating…"`.

### Milestone 5: End-to-End Verification
- Run backend lint, type-check, unit/integration tests, and build.
- Run frontend lint, type-check, tests, and build.

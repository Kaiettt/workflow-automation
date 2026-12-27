# Backend Refactoring Tasks (`monolith-backend/`)

## PR 1 — Execution Engine & DI Simplification (`execution`)
- [x] Inspect all call sites of `new NodeRunner(...)` and `new WorkflowEngine(...)` (including `*.spec.ts` and `test/*.e2e-spec.ts`).
- [x] Refactor `NodeRunner` constructor (`libs/execution/src/application/services/node-runner.ts`) to a single clean DI signature with `@Inject('NODE_EXECUTORS_MAP')` and `@Optional() @Inject(NodeTypePolicyPort)`.
- [x] Refactor `WorkflowEngine` constructor (`libs/execution/src/application/services/workflow-engine.ts`) to a single clean DI signature and add `static create(...)` for unit tests.
- [x] Remove manual `useFactory` providers for `NodeRunner` and `WorkflowEngine` in `libs/execution/src/execution.module.ts`.
- [x] Update affected unit tests to use `NodeRunner.create(...)` / `WorkflowEngine.create(...)`.
- [x] Verify: execution unit tests, lint, typecheck, build.

## PR 2 — Execution Repository Cleanup (`execution`)
- [x] Define `ExecutionResultRecord` (or reuse `ExecutionResult` domain type) and `WorkflowOwnerSuspendedError` in `libs/execution/src/domain/`.
- [x] Extract `mapExecutionResult(row)` in `libs/execution/src/infrastructure/persistence/prisma-execution.repository.ts` and type `findExecutionResult` / `findExecutionResultForOwner`.
- [x] Replace `ForbiddenException` in `createExecution` with `WorkflowOwnerSuspendedError`.
- [x] Narrow `saveNodeLog` fallback `catch` to missing-constraint errors only (preserve error propagation for unexpected DB failures).
- [x] Inject `ENCRYPTION_KEY` via Nest configuration/provider instead of `process.env['ENCRYPTION_KEY']` in `resolveCredential`.
- [x] Verify: execution unit/integration tests, lint, typecheck, build.

## PR 3 — Application Exception Hygiene (`execution`)
- [x] Add application/domain error classes in `libs/execution/src/application/errors/` (e.g., `InvalidCredentialFormatError`, `IdempotencyConflictError`, `WorkflowVersionNotFoundError`, `WorkflowExecutionForbiddenError`, `InvalidWorkflowDefinitionError`).
- [x] Replace `BadRequestException`, `ConflictException`, `NotFoundException`, and `ForbiddenException` in `NodeConfigResolver`, `ExecutionStarter`, and `StartExecutionHandler`.
- [x] Create `ExecutionExceptionFilter` in `libs/execution/src/presentation/http/` mapping those errors (plus `WorkflowOwnerSuspendedError`) to the exact existing HTTP status codes and payloads.
- [x] Attach `@UseFilters(ExecutionExceptionFilter)` to `ExecutionController`.
- [x] Verify: execution unit tests + execution E2E tests, lint, typecheck, build.

## PR 4 — Admin Module Decomposition & Boundary Cleanup (`admin`)
- [x] Export `safeExecutionErrorCode` from `libs/execution/src/index.ts` (or move to `@app/shared`) and update `libs/admin/src/infrastructure/prisma-admin-read.ts` import.
- [x] Replace `NotFoundException` in `PrismaAdminRead` with an `admin` application error mapped at the presentation layer.
- [x] Add explicit return types to `AdminReadQuery` handlers and `AdminController` `queries.execute<..., T>` calls.
- [x] Split `libs/admin/src/presentation/admin.controller.ts` into focused sub-controllers under `libs/admin/src/presentation/controllers/` while keeping all `api/admin/...` routes identical.
- [x] Add `AdminAuditController`, `AdminExecutionsController`, `AdminNodeTypesController`, `AdminUsersController`, `AdminDashboardController`, `AdminConnectorsController`, and `AdminBillingController` to `AdminModule`.
- [x] Replace remaining Nest HTTP exceptions in the admin node-type and subscription-plan infrastructure with application errors mapped by `AdminExceptionFilter`.
- [x] Verify: 59 focused admin unit tests pass; backend lint and TypeScript type-check pass; backend build passes.
- [x] Organize the admin module like neighboring modules: application commands/ports/queries/services/types/errors, infrastructure persistence, and presentation HTTP controllers/DTOs/filters/guards/validation.
- [ ] Admin integration suite: blocked in this environment because PostgreSQL at `localhost:5433` is unreachable and Docker Desktop's Linux engine is unavailable.

## PR 5 — Workflows Controller Guards & DTO Validation (`designer`)
- [x] Update `libs/designer/src/presentation/http/workflows.controller.ts` to apply `@UseGuards(JwtAuthGuard)` at class level and `@UseGuards(WorkflowOwnershipGuard)` only on `:id` routes; remove redundant method-level `@UseGuards(JwtAuthGuard)`.
- [x] Move `name` trimming and length validation from `renameWorkflow` into `RenameWorkflowDto`.
- [x] Verify: designer unit tests + workflow E2E tests, lint, typecheck, build.

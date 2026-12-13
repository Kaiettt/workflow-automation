# Backend Refactoring Plan (`monolith-backend/`)

> **Goal:** Improve readability, type safety, layer boundaries, and maintainability of `monolith-backend/` while preserving all API contracts, database schemas, CQRS flows, and execution behavior.
> **Standard:** [docs/backend/coding.standard.md](../../docs/backend/coding.standard.md)

## Guiding Principles

1. **Preserve behavior and contracts:** No changes to HTTP routes, request/response shapes, error status codes, or Prisma schemas.
2. **Simpler, not more abstract:** Remove dual-signature union constructors, redundant `useFactory` providers, and cross-layer HTTP exceptions rather than adding new abstraction layers.
3. **Incremental PR-sized slices:** Each phase is independently testable and verifiable.

---

## Phase 1 — Execution Engine & DI Simplification (High)

**Scope:**
- `libs/execution/src/application/services/node-runner.ts`
- `libs/execution/src/application/services/workflow-engine.ts`
- `libs/execution/src/execution.module.ts`
- Affected unit tests in `libs/execution/src/**`

**Current Issues:**
- `NodeRunner` and `WorkflowEngine` each expose overloaded union-typed constructors (`configResolverOrRepo`, `executorsOrCatalog`) with runtime type sniffing and `as` casts to support both Nest DI and legacy/test call sites.
- `ExecutionModule` uses manual `useFactory` providers for `NodeRunner` and `WorkflowEngine` solely because of those overloaded constructors.

**Target Design:**
- Standardize `NodeRunner` and `WorkflowEngine` constructors on their clean DI signatures with explicit `@Inject(...)` / `@Optional()` decorators.
- Retain `NodeRunner.create(...)` and add `WorkflowEngine.create(...)` for unit tests that construct instances without a Nest testing module.
- Register `NodeRunner` and `WorkflowEngine` directly as standard Nest providers in `ExecutionModule`.

---

## Phase 2 — Execution Persistence & Config Safety (High)

**Scope:**
- `libs/execution/src/infrastructure/persistence/prisma-execution.repository.ts`
- `libs/execution/src/domain/repositories/execution.repository.ts`
- `libs/execution/src/domain/models/execution.types.ts`

**Current Issues:**
- `PrismaExecutionRepository` imports `ForbiddenException` from `@nestjs/common` and throws it from `createExecution`.
- `resolveCredential` reads `process.env['ENCRYPTION_KEY']` directly instead of receiving validated configuration.
- `saveNodeLog` has an overly broad `catch {}` fallback that masks real database errors.
- `findExecutionResult` and `findExecutionResultForOwner` duplicate the 25-line row-to-result mapping and both return `Promise<unknown>`.

**Target Design:**
- Define explicit domain/application errors (e.g., `WorkflowOwnerSuspendedError`) instead of throwing `ForbiddenException` from the repository.
- Extract a shared `mapExecutionResult(row)` helper and type `findExecutionResult` / `findExecutionResultForOwner` with an explicit result interface.
- Narrow the `saveNodeLog` fallback catch to specific missing-constraint error codes (or remove if the unique constraint is guaranteed) so real DB errors surface.
- Inject the credential encryption key via configuration rather than reading `process.env` inside the repository.

---

## Phase 3 — Application-Layer Exception Hygiene in Execution (High)

**Scope:**
- `libs/execution/src/application/services/node-config-resolver.ts`
- `libs/execution/src/application/services/execution-starter.ts`
- `libs/execution/src/application/commands/start-execution/start-execution.command.ts`
- `libs/execution/src/presentation/http/execution.controller.ts`
- New `libs/execution/src/presentation/http/execution-exception.filter.ts`

**Current Issues:**
- `NodeConfigResolver` throws `BadRequestException`.
- `ExecutionStarter` throws `ConflictException`.
- `StartExecutionHandler` throws `NotFoundException`, `ForbiddenException`, and `BadRequestException`.

**Target Design:**
- Replace Nest HTTP exceptions in `execution` application services/handlers with explicit application/domain error classes.
- Map those errors to the exact existing HTTP status codes and payloads via an `ExecutionExceptionFilter` on `ExecutionController` (matching the existing `NodeTypePolicyExceptionFilter` pattern in `node-library`).

---

## Phase 4 — Admin Module Decomposition & Boundary Cleanup (Medium)

**Scope:**
- `libs/admin/src/presentation/admin.controller.ts`
- `libs/admin/src/application/admin-read.query.ts`
- `libs/admin/src/infrastructure/prisma-admin-read.ts`
- `libs/execution/src/index.ts`

**Current Issues:**
- `AdminController` (415 lines) and `PrismaAdminRead` (570 lines) handle 7+ unrelated admin domains through a single `AdminReadQuery` returning `unknown`.
- `PrismaAdminRead` throws `NotFoundException` from infrastructure.
- `PrismaAdminRead` imports `safeExecutionErrorCode` from `@app/execution/application/execution-error-code` instead of a public entry point.

**Target Design:**
- Split `AdminController` into focused controllers per domain (`AdminAuditController`, `AdminExecutionsController`, `AdminNodeTypesController`, `AdminUsersController`, `AdminDashboardController`, `AdminConnectorsController`, `AdminBillingController`) while preserving all `api/admin/...` routes.
- Add typed query/result contracts for `queries.execute(...)` calls instead of `unknown`.
- Replace `NotFoundException` in `PrismaAdminRead` with an application/domain not-found error mapped at the presentation boundary.
- Export `safeExecutionErrorCode` from `@app/execution` public `index.ts` (or `@app/shared`).

---

## Phase 5 — Workflows Controller Guards & DTO Validation (Low)

**Scope:**
- `libs/designer/src/presentation/http/workflows.controller.ts`
- `libs/designer/src/presentation/http/dtos/create-workflow.dto.ts`

**Current Issues:**
- Class-level `@UseGuards(JwtAuthGuard, WorkflowOwnershipGuard)` runs `WorkflowOwnershipGuard` on `GET /api/workflows` (which has no `:id` param), and `@UseGuards(JwtAuthGuard)` is redundantly repeated on individual methods.
- `renameWorkflow` manually trims and validates `body.name` in the controller instead of using `RenameWorkflowDto`.

**Target Design:**
- Apply `JwtAuthGuard` at class level and `WorkflowOwnershipGuard` only on `:id` endpoints.
- Move trim/length validation into `RenameWorkflowDto` using `class-transformer` / `class-validator`.

---

## Validation Strategy

After each phase:
1. Run `pnpm --filter monolith-backend test` (or targeted Jest suites for the modified lib).
2. Run `pnpm --filter monolith-backend lint` and `npx tsc --noEmit`.
3. Run `pnpm --filter monolith-backend build`.
4. Run relevant E2E tests (`test/*.e2e-spec.ts`) for execution, designer, and admin.

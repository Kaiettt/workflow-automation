# Refactoring Plan — FlowPilot

## 1. Objective

Improve code readability, maintainability, and consistency across the FlowPilot frontend and backend by identifying and refactoring:

- Long and complex functions.
- Files containing multiple unrelated responsibilities.
- Deeply nested conditionals and excessive branching.
- Duplicated business logic and data transformations.
- Repeated validation, mapping, and error-handling logic.
- Components with excessive state management or event-handling responsibilities.

The primary goal is to make the existing codebase easier to understand, test, debug, and extend without changing existing application behavior.

## 2. Scope

### Backend

Target: `monolith-backend/libs/`

Focus areas:
- Workflow execution and orchestration.
- Trigger activation and lifecycle management.
- HTTP and external integration packages.
- Workflow validation and publishing.
- Database queries and persistence.
- Subscription and payment processing.
- Authentication and OAuth integrations.
- Admin operations.

### Frontend

Target: `frontend/src/`

Focus areas:
- Workflow designer and canvas.
- Node configuration and properties panels.
- Execution monitoring and SSE.
- Workflow and version management.
- Admin pages.
- Reusable dialogs and complex UI components.
- Cron configuration and other utility logic.

## 3. Refactoring Principles

All refactoring work must follow these principles:

1. **Preserve existing behavior:** Do not change business rules, API contracts, database schemas, or user-facing behavior unless explicitly required.
2. **Improve readability:** Prefer clear names, small focused functions, and straightforward control flow.
3. **Single responsibility:** Each function, class, and component should have a clear and cohesive responsibility.
4. **Avoid overengineering:** Do not introduce abstractions, services, hooks, or design patterns without a concrete benefit.
5. **Reuse existing architecture:** Follow the current modular monolith structure and established project conventions.
6. **Keep changes focused:** Refactor incrementally instead of rewriting entire modules.
7. **Maintain testability:** Extract logic into independently testable units when doing so provides meaningful value.

## 4. Refactoring Tasks

### Phase 1 — Core Backend Execution and Trigger Lifecycle

Priority: Critical

#### 4.1 Workflow Execution Engine

File: `monolith-backend/libs/execution/src/application/services/workflow-engine.ts`

Targets:
- Refactor `runNodes()` into smaller, cohesive operations.
- Separate execution planning from node execution.
- Extract input aggregation and output preparation.
- Separate skip-condition evaluation from execution handling.
- Simplify error handling and execution-state transitions.

Expected outcome:
- Easier-to-follow execution flow.
- Clear separation between orchestration and individual operations.
- Improved testability of execution decisions.

#### 4.2 Trigger Activation Service

File: `monolith-backend/libs/triggers/src/application/activation.service.ts`

Targets:
- Refactor `listen()` and related lifecycle operations.
- Separate workflow definition loading and trigger discovery.
- Extract trigger preparation and endpoint grouping.
- Separate listener registration from cleanup operations.
- Simplify schedule synchronization and activation failure handling.

Expected outcome:
- Clear trigger activation lifecycle.
- Easier maintenance of webhook and schedule registration.
- Reduced complexity when replacing workflow versions.

Important behavior to preserve:
- Failed activation of a new version must not incorrectly disable the previously active version.
- Shared endpoints must not disrupt other workflows.
- Old endpoint cleanup must only remove resources that are no longer required.

#### 4.3 HTTP Integration Package

File: `monolith-backend/libs/apps/src/http/http.package.ts`

Targets:
- Separate HTTP method and URL validation.
- Extract query parameter, header, and body construction.
- Separate credential authentication from request construction.
- Isolate request execution and timeout handling.
- Simplify response parsing and error classification.

Expected outcome:
- Clear separation between request preparation, execution, and response processing.
- Easier testing of HTTP integration behavior.

Important behavior to preserve:
- SSRF protection.
- Redirect restrictions.
- Credential security.
- Request timeout behavior.
- Existing response and error formats.

#### 4.4 Execution and Webhook Processing

Review and refactor:
- Execution starter.
- Execution processor.
- Webhook receiver and processing command.
- Execution observer.
- Endpoint registrar.

Targets:
- Separate execution initialization from queue dispatch.
- Simplify background job processing.
- Improve failure handling and state transitions.
- Separate webhook validation from execution dispatch.
- Remove duplicated execution-related logic where appropriate.

Expected outcome:
- More understandable execution lifecycle.
- Clearer boundaries between application logic, queue processing, and infrastructure.

### Phase 2 — Backend Persistence and Business Logic

Priority: High

#### 4.5 Admin Read Operations

File: `monolith-backend/libs/admin/src/infrastructure/prisma-admin-read.ts`

Targets:
- Separate user-related queries.
- Separate workflow and dashboard queries.
- Separate connector-related queries.
- Separate billing-related queries.
- Extract complex data mapping and aggregation logic.

Expected outcome:
- Smaller and more focused persistence implementations.
- Easier maintenance of admin queries.
- Reduced coupling between unrelated read operations.

Follow the existing admin repository conventions and interfaces. Avoid changing public contracts.

#### 4.6 Workflow Validation

File: `monolith-backend/libs/designer/src/application/utils/workflow-validation.util.ts`

Targets:
- Separate draft-level validation.
- Extract node schema validation.
- Extract required configuration validation.
- Separate schedule configuration validation.
- Simplify graph structure validation.
- Separate cycle detection and output-handle validation.

Expected outcome:
- Easier-to-understand validation pipeline.
- More focused validation functions.
- Better unit test coverage.

#### 4.7 Repository and Database Operations

Review:
- Subscription repositories.
- Execution repositories.
- Account administration persistence.
- Other persistence files containing complex queries or mapping logic.

Targets:
- Extract repeated query construction where useful.
- Simplify complex Prisma query results mapping.
- Separate persistence operations by responsibility.
- Reduce duplicated transformation logic.

Expected outcome:
- More maintainable database access code.
- Clearer separation between database operations and business logic.

#### 4.8 Payment, OAuth, and External Integrations

Review:
- VNPay IPN processing.
- Subscription payment handling.
- Google OAuth services.
- Shared OAuth services.
- Messenger API integration.
- Other external integration packages.

Targets:
- Separate request construction, validation, and response handling.
- Simplify authentication and token handling.
- Improve error classification.
- Extract duplicated integration logic only where appropriate.

Important behavior to preserve:
- Payment idempotency.
- Transaction boundaries.
- OAuth security and token lifecycle.
- Existing external API contracts.

### Phase 3 — Workflow Designer Frontend

Priority: High

#### 4.9 Designer Page

File: `frontend/src/features/workflow/pages/DesignerPage.tsx`

Targets:
- Refactor `handlePublish()`.
- Refactor `handleNodeDataChange()`.
- Simplify restore and template handling.
- Separate unrelated event-handling responsibilities.
- Extract complex state transformations where useful.

Expected outcome:
- Smaller event handlers.
- Clearer page-level orchestration.
- Easier maintenance of designer behavior.

#### 4.10 Properties Panel

File: `frontend/src/features/workflow/components/PropertiesPanel.tsx`

Targets:
- Separate selected-node resolution.
- Simplify schema-derived configuration fields.
- Separate credential and OAuth handling.
- Simplify dynamic output configuration.
- Extract reusable configuration UI only when appropriate.

Expected outcome:
- Easier-to-maintain node configuration.
- Reduced complexity in the main component.

#### 4.11 Canvas and Designer Components

Review:
- `Canvas.tsx`
- `DesignerLayout.tsx`
- `NodeOutputInspector.tsx`
- `PublishValidationDialog.tsx`
- `VersionHistoryDialog.tsx`
- `AddCredentialDialog.tsx`

Targets:
- Separate rendering from complex event handling.
- Simplify graph-related transformations.
- Reduce duplicated UI logic.
- Extract cohesive reusable components.

Expected outcome:
- More focused components.
- Improved readability and maintainability.

### Phase 4 — Execution Monitoring and Frontend Utilities

Priority: High

#### 4.12 SSE and Execution Monitoring

Review:
- `frontend/src/features/workflow/api/sse-client.ts`
- `frontend/src/features/workflow/hooks/useExecutionMonitor.ts`
- `frontend/src/features/workflow/utils/execution-cache.util.ts`

Targets:
- Separate SSE connection lifecycle management.
- Simplify event parsing and handling.
- Improve execution-state synchronization.
- Extract cache update logic where useful.
- Simplify reconnection and cleanup behavior.

Expected outcome:
- Easier-to-understand real-time execution monitoring.
- More reliable resource cleanup.
- Better testability of event processing.

#### 4.13 Cron Utilities and Configuration

Review:
- `frontend/src/features/workflow/utils/cron.util.ts`
- `frontend/src/features/workflow/components/config-fields/CronField.tsx`

Targets:
- Separate cron parsing, formatting, and next-run calculation.
- Simplify preset conversion logic.
- Separate timezone-related operations.
- Reduce complexity in the CronField component.

Expected outcome:
- Clearer cron utility responsibilities.
- Easier testing of cron parsing and scheduling previews.

### Phase 5 — Workflow Management and Admin Frontend

Priority: Medium

#### 4.14 Workflow and Version Management

Review:
- `WorkflowListPage.tsx`
- `VersionListPage.tsx`
- `VersionDetailPage.tsx`
- `WorkflowTable.tsx`
- `WorkflowCanvasPreview.tsx`

Targets:
- Simplify data loading and event handlers.
- Separate filtering and pagination logic.
- Extract complex transformations.
- Reduce duplicated workflow and version management logic.

#### 4.15 Admin Pages

Review:
- `AdminBillingPage.tsx`
- `UsersPage.tsx`
- `NodeTypesPage.tsx`
- `ExecutionsPage.tsx`
- `AuditEventsPage.tsx`
- `ConnectorsPage.tsx`
- `UserDetailPage.tsx`

Targets:
- Simplify page-level state management.
- Separate data operations from presentation.
- Extract repeated table, filter, and dialog logic where appropriate.
- Simplify complex event handlers.

Expected outcome:
- Consistent and maintainable admin components.
- Less duplicated UI logic.

## 5. Additional Codebase Inspection

The files above are initial candidates, not the complete scope of possible improvements.

During implementation, inspect the remaining application source files in both frontend and backend to identify additional opportunities.

Look specifically for:
- Functions with excessive length or branching.
- Nested loops and conditional logic.
- Multiple responsibilities within one function.
- Repeated code blocks.
- Complex data transformations.
- Large components with unrelated state and event handlers.
- Utility files containing unrelated operations.

Do not refactor files solely because they have many lines. Static configuration, sample data, node guides, and shared UI primitives should generally remain unchanged unless they have a concrete maintainability problem.

## 6. Implementation Workflow

For each identified candidate:

1. Inspect the complete source file and its related dependencies.
2. Understand the current business logic and execution flow.
3. Identify specific readability and maintainability problems.
4. Inspect existing tests and add missing characterization tests where necessary.
5. Propose a small refactoring with clearly defined responsibilities.
6. Implement the refactoring without changing external behavior.
7. Run relevant tests, type checks, lint, and build commands.
8. Review the final diff for unnecessary abstractions and unrelated modifications.

Work incrementally. Complete and verify one logical refactoring before moving to the next.

## 7. Testing and Verification

### Backend
- Run relevant unit tests.
- Run integration tests for affected modules.
- Verify execution lifecycle and state transitions.
- Verify webhook and schedule activation behavior.
- Verify queue processing and failure handling.
- Verify payment idempotency and subscription behavior.
- Run TypeScript type checks, lint, and build.

### Frontend
- Run relevant component and utility tests.
- Verify workflow designer interactions.
- Verify node configuration and credential handling.
- Verify execution monitoring and SSE lifecycle.
- Verify workflow publishing and version restoration.
- Run TypeScript type checks, lint, and build.

Use the actual scripts defined in each project's `package.json`; do not assume command names.

## 8. Completion Criteria

The refactoring task is considered complete when:

- [ ] All identified high-priority complex functions have been reviewed.
- [ ] Important long functions have been simplified or split where beneficial.
- [ ] Mixed responsibilities have been separated where appropriate.
- [ ] Duplicated logic has been reduced without introducing unnecessary abstractions.
- [ ] Existing business logic and API contracts remain unchanged.
- [ ] Relevant tests pass.
- [ ] Type checks, lint, and builds pass.
- [ ] No unrelated feature changes or database schema modification`s are introduced.
- [ ] Code follows the existing backend and frontend coding standards.
- [ ] The final changes are reviewed for readability and maintainability.

## 9. Constraints and Non-Goals

This task is strictly focused on code quality and maintainability.

Do not:
- Rewrite the application architecture.
- Migrate the modular monolith to microservices.
- Introduce new frameworks or libraries.
- Change database schemas or API contracts.
- Modify business rules or execution behavior.
- Introduce abstractions for trivial operations.
- Perform unrelated
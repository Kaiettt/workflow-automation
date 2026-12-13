# Frontend Refactoring Tasks (`frontend/`)

## PR 1 — Deduplicate `ConfigField` Schema Dispatch
- [x] Hoist `CronField` and `TimezoneField` checks to early-return guard clauses in `src/features/workflow/components/config-fields/ConfigField.tsx`.
- [x] Remove the 8 duplicated `CronField` / `TimezoneField` blocks from all other branches.
- [x] Verify: existing `PropertiesPanel` / `ConfigField` tests, lint, typecheck, build.

## PR 2 — `PropertiesPanel` Layering & State Ownership
- [x] Add an integration OAuth API/service function for `/api/integrations/google/auth` and remove `apiClient` import from `src/features/workflow/components/PropertiesPanel.tsx`.
- [x] Extract the selected-node form in `PropertiesPanel.tsx` into an inner component rendered with `key={selectedNode.id}` to eliminate render-time `setPrevNodeId` / `setLocalConfig`.
- [x] Verify: `PropertiesPanel` tests, lint, typecheck, build.

## PR 3 — Workflow API/Service & Execution Monitor Cleanup
- [x] Remove `useAuthStore` import from `src/features/workflow/api/workflow.api.ts` and type `getDraft` / `saveDraft`.
- [x] Remove redundant pass-through `try/catch` wrappers in `src/features/workflow/services/workflow.service.ts` and let `getNodeTypes()` reject on failure.
- [x] Add `executionDetailQueryKey(executionId)` in `src/features/workflow/utils/execution-cache.util.ts` and use it in `useExecution.ts` and `useExecutionMonitor.ts`.
- [x] Replace `alert(...)` in `src/features/workflow/hooks/useExecutionMonitor.ts` with `startExecutionError` rendered as an inline `Alert` in `VersionDetailPage.tsx`.
- [x] Update affected unit tests (`useWorkflowMutations.test.tsx`, `VersionDetailPage.test.tsx`, `execution-cache.util.test.ts`).
- [x] Verify: frontend unit tests, lint, typecheck, build.

## PR 4 — `DesignerPage` Dialog Extraction
- [x] Extract `PublishSuccessDialog` and `TemplateReplaceDialog` into `src/features/workflow/components/dialogs/`.
- [x] Extract publish activation message mapping into a small pure helper in `DesignerPage.tsx` (or `workflow-validation.model.ts`).
- [x] Verify: `DesignerPage` tests, lint, typecheck, build.

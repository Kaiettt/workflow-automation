# Frontend Refactoring Plan (`frontend/`)

> **Goal:** Improve component readability, state ownership, API/service layering, and error handling in `frontend/` while preserving all user-visible behavior, routes, and API contracts.
> **Standard:** [docs/frontend/coding.standard.md](../../docs/frontend/coding.standard.md)

## Guiding Principles

1. **Preserve user-visible behavior:** Keep all UI flows, routes, accessibility attributes, and API request/response expectations intact.
2. **Simpler, not more abstract:** Remove duplicated branches, pass-through error-swallowing wrappers, and render-time state mutations rather than introducing new frameworks.
3. **Incremental PR-sized slices:** Each phase is independently testable with Vitest, ESLint, TypeScript, and Vite build.

---

## Phase 1 — Deduplicate `ConfigField` Schema Dispatch (High)

**Scope:**
- `src/features/workflow/components/config-fields/ConfigField.tsx`

**Current Issues:**
- `CronField` and `TimezoneField` rendering blocks are copy-pasted **8 times** inside every schema branch (`x-connectorKeyFrom`, `x-connectorKey`, `x-loadOptions`, `array`, `boolean`, `enum`, `integer`/`number`, and fallback), inflating the file to 445 lines with ~280 lines of dead/duplicated branches.

**Target Design:**
- Hoist `CronField` and `TimezoneField` as two early-return guard clauses right after `hideWhen`.
- Keep each remaining schema branch focused solely on its own field type.

---

## Phase 2 — `PropertiesPanel` Layering & State Ownership (High)

**Scope:**
- `src/features/workflow/components/PropertiesPanel.tsx`
- Integration/connector API & service module (for Google OAuth initiation)

**Current Issues:**
- `PropertiesPanel` imports `apiClient` directly and performs a raw `apiClient.get('/api/integrations/google/auth')` call inside `handleConnect`.
- `PropertiesPanel` syncs `localConfig` during render (`if (selectedNodeId !== prevNodeId) { setPrevNodeId(...); setLocalConfig(...); }`).

**Target Design:**
- Move the `/api/integrations/google/auth` call into a dedicated API/service function so components never import `apiClient`.
- Split the selected-node editor into an inner component keyed by `key={selectedNode.id}` so `localConfig` and `oauthError` initialize cleanly via `useState` without render-time `setState`.

---

## Phase 3 — Workflow Service, API & Execution Monitor Error Handling (Medium)

**Scope:**
- `src/features/workflow/api/workflow.api.ts`
- `src/features/workflow/services/workflow.service.ts`
- `src/features/workflow/hooks/useExecution.ts`
- `src/features/workflow/hooks/useExecutionMonitor.ts`
- `src/features/workflow/utils/execution-cache.util.ts`
- `src/features/workflow/pages/VersionDetailPage.tsx`

**Current Issues:**
- `workflowApi.createWorkflow` imports `useAuthStore` and sends `ownerId` in the body even though the backend authenticates via JWT.
- `workflowService` wraps simple pass-through calls (`createWorkflow`, `getWorkflows`, `renameWorkflow`, `deleteWorkflow`, `saveDraft`) in `try/catch` blocks that overwrite `AxiosError` with generic `new Error('Failed to ...')`.
- `workflowService.getNodeTypes()` catches errors and returns `[]`, preventing `DesignerPage`'s `nodeTypesError` retry UI from working.
- `useExecutionMonitor` uses `window.alert(...)` on run failure instead of returning an error state to `VersionDetailPage`.
- `['execution', executionId]` query key is hardcoded in both `useExecution.ts` and `useExecutionMonitor.ts`.

**Target Design:**
- Remove `useAuthStore` coupling from `workflow.api.ts` and add explicit types for `getDraft` / `saveDraft`.
- Remove redundant pass-through `try/catch` wrappers in `workflow.service.ts` (or extract server `message` consistently like `executionService.startExecution`), and let `getNodeTypes()` reject so TanStack Query surfaces errors.
- Add `executionDetailQueryKey(executionId)` to `execution-cache.util.ts` and use it in `useExecution` and `useExecutionMonitor`.
- Replace `alert(...)` in `useExecutionMonitor` with a `startExecutionError` state rendered as an inline `Alert` in `VersionDetailPage`.

---

## Phase 4 — `DesignerPage` Composition Cleanup (Medium)

**Scope:**
- `src/features/workflow/pages/DesignerPage.tsx`
- New `src/features/workflow/components/dialogs/PublishSuccessDialog.tsx`
- New `src/features/workflow/components/dialogs/TemplateReplaceDialog.tsx`

**Current Issues:**
- `DesignerPage.tsx` (410 lines) combines React Flow state, draft sync, publish validation/activation outcome formatting, template confirmation, and two inline `<Dialog>` modals.

**Target Design:**
- Extract `PublishSuccessDialog` and `TemplateReplaceDialog` into `components/dialogs/` (matching `DeleteWorkflowDialog`).
- Extract publish activation outcome formatting into a small helper so `handlePublish` is linear and easy to follow.

---

## Validation Strategy

After each phase:
1. Run `pnpm --filter frontend test` (Vitest).
2. Run `pnpm --filter frontend lint` and `npx tsc --noEmit`.
3. Run `pnpm --filter frontend build`.

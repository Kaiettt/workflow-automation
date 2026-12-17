# Tasks: Designer Auto-Save Node Persistence

- [x] **1. Diagnose & reproduce**: Built Vitest repro simulating slow `saveDraft` + `getDraft` refetch and confirmed newly added node disappeared from `DesignerPage`.
- [x] **2. Fix**:
  - Guarded initial draft hydration per `workflowId` in `DesignerPage.tsx`.
  - Updated `useSaveDraftMutation.onSuccess` in `useWorkflowMutations.ts` to update `draftKeys.detail(id)` with `setQueryData`.
  - Stabilized `saveDraft` callback identity and serialized/coalesced in-flight saves in `useDraftAutoSave.ts`.
- [x] **3. Regression tests**: Added slow auto-save regression coverage to `DesignerPage.test.tsx` and `useDraftAutoSave.test.ts`.
- [x] **4. Verify**:
  - `cd frontend; npm run build` (`eslint .`, `tsc -b`, `vite build`): passed (exit code 0).
  - `cd frontend; npm test -- src/features/workflow/pages/DesignerPage.test.tsx src/features/workflow/hooks/useDraftAutoSave.test.ts src/features/workflow/hooks/useWorkflowDraft.test.tsx`: 3 test files, 10 tests passed.

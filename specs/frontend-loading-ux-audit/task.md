# Tasks: Frontend Loading UX Audit Fixes

- [x] **1. Audit & spec**: Audited `frontend/src` across `admin`, `auth`, `billing`, `home`, and `workflow`; created concise `spec.md` and `task.md`.
- [x] **2. Auth batch**: Fixed `RegisterForm.tsx` and `ForgotPasswordForm.tsx` (separated `resending` from `loading`, disabled inputs/navigation while busy, added spinner on resend).
- [x] **3. Billing batch**: Fixed `PaymentResultPage.tsx` (refetch spinner/disable on `Check status again`), `BillingDashboardPage.tsx` (initial load spinner + `pendingPlanId`), and `PricingPlansGrid.tsx` (spinner + pending label on active plan).
- [x] **4. Admin batch**: Fixed `AdminBillingPage.tsx` (spinner in `StateMessage`, `aria-busy`/opacity on `isFetching`, plan dropdown loading/error state), `ConnectorsPage.tsx` (spinner, retry button, `aria-busy`/opacity on `isFetching`), `PlanEditDialog.tsx` (dismissal guard, disabled inputs, spinner), and `ConnectorPolicyDialog.tsx` (dismissal guard, spinner).
- [x] **5. Workflow batch**: Fixed `PropertiesPanel.tsx` / `ConfigField.tsx` / `CredentialField.tsx` (OAuth connect spinner/disable), `DesignerPage.tsx` / `TemplateReplaceDialog.tsx` (template apply loading/lock), `VersionHistoryDialog.tsx` (loading spinner, per-row restoring spinner, dismissal guard), `RestoreConflictDialog.tsx` (dismissal guard, disabled options, spinner), `AddCredentialDialog.tsx` (busy inputs/cancel/dismissal guard, spinner), `DesignerLayout.tsx` (publish spinner), and `TemplateGalleryDialog.tsx` (dismissal guard, spinner).
- [x] **6. Verify**:
  - `npm --prefix frontend run lint` (`eslint . --cache`): passed (exit code 0).
  - `npm --prefix frontend run build` (`tsc -b && vite build`): passed (exit code 0, built in 7.37s).
  - `npm --prefix frontend test -- src/features/auth src/features/billing src/features/admin/billing src/features/admin/components/connectors src/features/workflow/pages/DesignerPage.test.tsx`: 16 test files passed, 53/53 tests passed.

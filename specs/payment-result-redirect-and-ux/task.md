# Tasks: Payment Result Redirect & Failure UX

- [x] **1. Spec & scenarios**: Create condensed `spec.md` and `task.md`.
- [x] **2. Red (Tests)**: Updated `PaymentResultPage.test.tsx` and added `BillingDashboardPage.test.tsx` for SC-PAY-UX-01..04.
  - Red run (`npm test -- src/features/billing/pages/PaymentResultPage.test.tsx src/features/billing/pages/BillingDashboardPage.test.tsx`): failed 7/8 tests before implementation.
- [x] **3. Green (Implementation)**: Updated `PaymentResultPage.tsx` and `BillingDashboardPage.tsx` with 3s countdown redirect to `/billing`, billing query invalidation, distinct failure/cancel/pending/error UI, and dismissible dashboard confirmation banner.
- [x] **4. Verify**:
  - `cd frontend; npm run build` (`eslint .`, `tsc -b`, `vite build`): passed (exit code 0).
  - `cd frontend; npm test -- src/features/billing`: 5 test files, 11 tests passed.

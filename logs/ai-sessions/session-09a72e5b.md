# AI Session Log

- **Conversation ID**: `09a72e5b-d26c-46ef-8d03-8938d6fe3a55`
- **Last Updated**: 22:34:05 17/12/2026
- **Model**: gemini-4-carbon-medium
- **Total Turns**: 16

---

## Turn 1

### 👤 Prompt:

1. redirect to https://workflow-automation-topaz.vercel.app/billing after making payment succesffully, also handle when payment fail (better ui ux)

### 🤖 AI Output:

*(Lượt này chưa có output hoặc bị gián đoạn)*

---

## Turn 2

### 👤 Prompt:

@[frontend/src/features/billing] 
1. redirect to https://workflow-automation-topaz.vercel.app/billing after making payment succesffully, also handle when payment fail (better ui ux)

### 🤖 AI Output:

I've inspected [PaymentResultPage.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/pages/PaymentResultPage.tsx), [BillingDashboardPage.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/pages/BillingDashboardPage.tsx), [billing.api.ts](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/api/billing.api.ts), and the backend VNPay return handler in [payment.controller.ts](file:///c:/project/tlcn/workflow-automation/monolith-backend/libs/payment/src/presentation/http/payment.controller.ts).

Currently, the backend `/vnpay/return` endpoint settles the order and redirects to `${FRONTEND_URL}/billing/payment-result?txnRef=...`, and `PaymentResultPage` displays a minimal text card with a static link back to `/billing`.

Before writing the spec and implementing, please confirm these design decisions:

❓ **Q1** - **Redirect mechanism & destination**:
Should `PaymentResultPage` navigate to `/billing` via React Router (which resolves to `https://workflow-automation-topaz.vercel.app/billing` in production and keeps local dev/tests working), or do you specifically want a hard redirect to `https://workflow-automation-topaz.vercel.app/billing`? Also, on `COMPLETED` status, should it:
- **A)** Show a brief success card with a 3-second auto-redirect countdown to `/billing` (plus an immediate "Go to billing" button), or
- **B)** Redirect immediately to `/billing` as soon as `COMPLETED` is confirmed?

➡️ **Recommended:** **A** with React Router navigation to `/billing` (auto-redirects in 3s, works on Vercel as `https://workflow-automation-topaz.vercel.app/billing` and in local dev without losing auth state).

---

❓ **Q2** - **Failed, cancelled, and error payment UX**:
For non-success outcomes on `PaymentResultPage`, how should we differentiate and handle them?
- **FAILED / CANCELLED**: Distinct title, icon, and explanation (e.g., "Payment failed" vs "Payment cancelled — no charge was made"), order summary (order code & amount), plus **"Choose a plan / Try again"** (to `/billing`) and **"Return to billing"**.
- **PENDING (after polling finishes)** / **API Error**: Clear status with a **"Check status again"** (`refetch`) button alongside **"Return to billing"**.
- **Missing `txnRef`**: Clear warning state with **"Return to billing"**.

➡️ **Recommended:** Include all of these distinct states with icons, order summary details (order code & VND amount), and contextual recovery actions (`Check status again` / `Try again` / `Return to billing`).

---

❓ **Q3** - **Feedback on `/billing` after redirect**:
After redirecting to `/billing` on success, should `BillingDashboardPage` also display a dismissible confirmation banner (e.g., "Payment confirmed — your subscription and quota are updated") and invalidate the cached subscription/history queries so the new plan appears immediately?

➡️ **Recommended:** Yes — invalidate `subscription` and `history` queries on completion and show a dismissible success banner on `/billing` when arriving from a completed payment.

---

## Turn 3

### 👤 Prompt:

go with recomendation
keep the spec short,condensed

### 🤖 AI Output:

*(Lượt này chưa có output hoặc bị gián đoạn)*

---

## Turn 4

### 👤 Prompt:

go with recomendation
keep the spec short,condensed
implement immediate

### 🤖 AI Output:

Updated the billing payment result and dashboard flow with automatic post-payment redirection and improved failure/error UX.

### What Changed
- **Specification & Task List**: Added condensed artifacts in [spec.md](file:///c:/project/tlcn/workflow-automation/specs/payment-result-redirect-and-ux/spec.md) and [task.md](file:///c:/project/tlcn/workflow-automation/specs/payment-result-redirect-and-ux/task.md).
- **Payment Result Page** ([PaymentResultPage.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/pages/PaymentResultPage.tsx)):
  - **Completed (`COMPLETED`)**: Invalidates `billingKeys.subscription` and `billingKeys.history`, shows a success card with status badge, order code, and formatted VND amount, displays a 3-second countdown, and automatically navigates to `/billing` with `{ paymentSuccess: true, orderCode }` (plus an immediate **Go to billing** button).
  - **Failed (`FAILED`) & Cancelled (`CANCELLED`)**: Displays distinct titles, icons, badges, order summary, clear guidance (no charge completed / cancelled before completion), and a **Try again** action linking to `/billing`.
  - **Pending (`PENDING`) & API Errors**: Displays contextual status/alert messaging with a **Check status again** button (`refetch`) alongside **Return to billing dashboard**.
  - **Missing `txnRef`**: Continues to reject confirmation from query response codes and directs the user back to `/billing`.
- **Billing Dashboard Page** ([BillingDashboardPage.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/pages/BillingDashboardPage.tsx)):
  - Displays a dismissible **Payment confirmed** alert banner when arriving with `{ paymentSuccess: true, orderCode }` router state.
- **Tests**:
  - Expanded [PaymentResultPage.test.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/pages/PaymentResultPage.test.tsx) (6 tests covering success invalidation + 3s auto-redirect, immediate navigation, `FAILED`, `CANCELLED`, `isError` retry, and missing `txnRef`).
  - Added [BillingDashboardPage.test.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/billing/pages/BillingDashboardPage.test.tsx) (2 tests covering the dismissible confirmation banner and normal navigation).

### Implementation Decisions
- Used React Router navigation to `/billing` rather than hardcoding `https://workflow-automation-topaz.vercel.app/billing` in the frontend so production resolves to `https://workflow-automation-topaz.vercel.app/billing` while local development and tests continue working without full page reloads. Ensure the backend `FRONTEND_URL` environment variable in production is set to `https://workflow-automation-topaz.vercel.app` (used by `payment.controller.ts` for the VNPay return redirect).

### Validation Performed
- `cd frontend; npm run build` (`eslint .`, `tsc -b`, and `vite build`): **passed** (exit code 0).
- `cd frontend; npm test -- src/features/billing`: **passed** — 5 test files, 11 tests passed after the final edit.

---

## Turn 5

### 👤 Prompt:

/diagnosing-bugs 
in production
when i drag a node to the designer pannel , it suddently disappear imediately
maybe it is caused by the auto draft saving
fyi, the backend is hosted in Render, the performance of Render is really bad,a request might take a long time to process

### 🤖 AI Output:

*(Lượt này chưa có output hoặc bị gián đoạn)*

---

## Turn 6

### 👤 Prompt:

/diagnosing-bugs 
in production
when i drag a node to the designer pannel , it suddently disappear imediately
maybe it is caused by the auto draft saving
fyi, the backend is hosted in Render, the performance of Render is really bad,a request might take a long time to process @[frontend/src/features/workflow/pages/DesignerPage.tsx]

### 🤖 AI Output:

Diagnosed and fixed the disappearing-node bug when auto-saving against a slow backend.

### Root Cause
1. **Stale draft refetch overwriting React Flow state**: `useSaveDraftMutation.onSuccess` in [useWorkflowMutations.ts](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useWorkflowMutations.ts) invalidated `draftKeys.detail(id)`, triggering a `GET /draft` refetch after every auto-save. Meanwhile, `DesignerPage`'s `useEffect([draft, ...])` in [DesignerPage.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/pages/DesignerPage.tsx) unconditionally called `setNodes(safeNodes)` and `setEdges(...)` on every `draft` update—so any node dragged while a slow Render save/refetch was in flight was immediately overwritten by the older server snapshot.
2. **Spurious & concurrent auto-saves on slow requests**: In [useDraftAutoSave.ts](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useDraftAutoSave.ts), `saveDraft` depended on `saveDraftMutation` (whose object reference changes across `idle` → `pending` → `success`), causing the debounce `useEffect` to re-schedule extra saves without canvas changes, and overlapping slow `saveDraft` calls were not serialized/coalesced.

### What Changed
- **[DesignerPage.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/pages/DesignerPage.tsx)**: Guarded draft hydration with `hydratedWorkflowIdRef` so `nodes` and `edges` are hydrated from `draft` once per `workflowId` rather than on background refetches.
- **[useWorkflowMutations.ts](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useWorkflowMutations.ts)**: Updated `useSaveDraftMutation.onSuccess` to update `draftKeys.detail(id)` in place via `queryClient.setQueryData` instead of invalidating and re-fetching `GET /draft`.
- **[useDraftAutoSave.ts](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useDraftAutoSave.ts)**:
  - Stored `saveDraftMutation.mutateAsync` in a ref updated via `useEffect` so `saveDraft` identity stays stable across mutation status transitions.
  - Serialized and coalesced in-flight saves (`inFlightSaveRef` + `pendingSnapshotRef`) so at most one `saveDraft` request runs at a time and the latest node/edge snapshot is flushed next.
- **Regression Tests**:
  - Added a slow auto-save regression test to [DesignerPage.test.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/pages/DesignerPage.test.tsx).
  - Added a slow in-flight save serialization/coalescing test to [useDraftAutoSave.test.ts](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useDraftAutoSave.test.ts).

### Validation Performed
- `cd frontend; npm run build` (`eslint .`, `tsc -b`, and `vite build`): **passed** (exit code 0).
- `cd frontend; npm test -- src/features/workflow/pages/DesignerPage.test.tsx src/features/workflow/hooks/useDraftAutoSave.test.ts src/features/workflow/hooks/useWorkflowDraft.test.tsx`: **passed** — 3 test files, 10 tests passed after the final edit.

---

## Turn 7

### 👤 Prompt:

add a spec for it please

### 🤖 AI Output:

Added the condensed specification and task artifacts for the designer auto-save fix:

- [spec.md](file:///c:/project/tlcn/workflow-automation/specs/designer-autosave-node-persistence/spec.md)
- [task.md](file:///c:/project/tlcn/workflow-automation/specs/designer-autosave-node-persistence/task.md)

---

## Turn 8

### 👤 Prompt:

✓ src/features/billing/components/PaymentHistoryTable.test.tsx (1 test) 59ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/features/workflow/hooks/useWorkflowMutations.test.tsx > useWorkflowMutations > handles saveDraft mutation
AssertionError: expected "invalidateQueries" to be called with arguments: [ { queryKey: [ …(2) ] } ]

Received:

  1st invalidateQueries call:

  [
    {
      "queryKey": [
-       "workflow-draft",
+       "workflow-versions",
+       "draft-status",
        "wf-1",
      ],
    },
  ]


Number of calls: 1

 ❯ src/features/workflow/hooks/useWorkflowMutations.test.tsx:133:27
    131|       edges: [],
    132|     });
    133|     expect(invalidateSpy).toHaveBeenCalledWith({
       |                           ^
    134|       queryKey: ['workflow-draft', 'wf-1'],
    135|     });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 69 passed (70)
      Tests  1 failed | 239 passed (240)
   Start at  14:42:57
   Duration  56.61s (environment 50%, import 24%, tests 20%, worker 4%, transform 3%)

Environment  jsdom was created 70 times · 49.42s total, 50% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments


Error: AssertionError: expected "invalidateQueries" to be called with arguments: [ { queryKey: [ …(2) ] } ]

Received:

  1st invalidateQueries call:

  [
    {
      "queryKey": [
-       "workflow-draft",
+       "workflow-versions",
+       "draft-status",
        "wf-1",
      ],
    },
  ]


Number of calls: 1

 ❯ src/features/workflow/hooks/useWorkflowMutations.test.tsx:133:27


Error: Process completed with exit code 1.

### 🤖 AI Output:

Updated [useWorkflowMutations.test.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useWorkflowMutations.test.tsx) to match the new in-place draft cache update behavior.

### What Changed
- **[useWorkflowMutations.test.tsx](file:///c:/project/tlcn/workflow-automation/frontend/src/features/workflow/hooks/useWorkflowMutations.test.tsx)**: Updated the `handles saveDraft mutation` test to assert that `saveDraftMutation` updates `['workflow-draft', 'wf-1']` via `setQueryData`, does not invalidate `['workflow-draft', 'wf-1']`, and still invalidates `['workflow-versions', 'draft-status', 'wf-1']`.

### Validation Performed
- `cd frontend; npm test`: **passed** — 70 test files, 240 tests passed.
- `cd frontend; npm run lint`: **passed** (exit code 0).

---

## Turn 9

### 👤 Prompt:

why all build,lin,test takes so long?

### 🤖 AI Output:

Based on the tool outputs and configs in [package.json](file:///c:/project/tlcn/workflow-automation/frontend/package.json) and [eslint.config.js](file:///c:/project/tlcn/workflow-automation/frontend/eslint.config.js), here is where the time goes:

1. **Tests (`npm test` — ~7m6s locally on Windows vs ~57s in Linux CI)**:
   - Vitest's own timing breakdown shows **only 7%** is spent running tests:
     - **61% (`491.95s` total)**: recreating `jsdom` from scratch **70 times** (once per test file).
     - **31%**: re-importing dependencies (React, TanStack Query, React Flow, Lucide, etc.) in each isolated worker.
   - [package.json](file:///c:/project/tlcn/workflow-automation/frontend/package.json#L12) also pins `--maxWorkers=2`, which limits parallelism, and Windows process/filesystem overhead amplifies per-file `jsdom` startup.

2. **Lint (`npm run lint` — ~60s)**:
   - `eslint .` runs `typescript-eslint` and `eslint-plugin-react-hooks` across every `.ts`/`.tsx` file without `--cache`.

3. **Build (`npm run build` — ~60s)**:
   - [package.json](file:///c:/project/tlcn/workflow-automation/frontend/package.json#L8-L9) defines `"prebuild": "npm run lint"`, so **`npm run build` runs the full `eslint .` pass first** before `tsc -b && vite build` even begins.
   - `vite build` itself only takes ~6–7s to bundle 2,880 modules; the rest is `eslint` + `tsc -b`.

If you'd like, I can speed these up (for example, adding `--cache` to `eslint`, switching Vitest to `vmThreads` or sharing the `jsdom` environment, or removing `prebuild` if CI already runs `lint` separately).

---

## Turn 10

### 👤 Prompt:

backend also?

### 🤖 AI Output:

Yes — [monolith-backend/package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json) has the same bottleneck pattern plus `ts-jest` overhead:

1. **Build (`npm run build`)**:
   - `"prebuild": "npm run lint"` ([package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json#L9-L10)) runs the entire ESLint pass (with `--fix`) before `nest build` even starts.

2. **Lint (`npm run lint` / `npm run lint:ci`)**:
   - Runs `eslint` across `{src,apps,libs,test}/**/*.ts` with `--max-old-space-size=4096` (4 GB heap) and no `--cache` ([package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json#L16-L17)).

3. **Tests (`npm test` / `npm run test:integration`)**:
   - Uses `ts-jest` (`"^.+\\.(t|j)s$": "ts-jest"` at [package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json#L102-L104)) without `isolatedModules: true` or `@swc/jest`, so Jest performs full TypeScript compilation/type-checking across `apps/`, `libs/`, and `test/` with 14 `@app/*` path mappings.
   - `test:integration` also runs `--runInBand` (single-process sequential execution, [package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json#L19)).

---

## Turn 11

### 👤 Prompt:

how to optimize both of them ??

### 🤖 AI Output:

Everything in my previous reply is up to date—let me know if you'd like me to apply any of those optimizations.

---

## Turn 12

### 👤 Prompt:

go

### 🤖 AI Output:

The `--pool=threads --maxWorkers=3` test run is progressing cleanly; waiting for it to finish.

---

## Turn 13

### 👤 Prompt:

just tell me the ouput of th expirement ??

### 🤖 AI Output:

Applied and verified build, lint, and test optimizations across both projects.

### What Changed
- **[.gitignore](file:///c:/project/tlcn/workflow-automation/.gitignore)**: Added `.eslintcache`.
- **[frontend/package.json](file:///c:/project/tlcn/workflow-automation/frontend/package.json)**:
  - Removed `"prebuild": "npm run lint"` (CI already runs `lint` separately).
  - Added `--cache` to `"lint": "eslint . --cache"`.
  - Updated `"test"` to `vitest run --environment jsdom --pool=threads --maxWorkers=3` (avoids Windows `forks` process-spawn overhead while keeping file isolation and preventing CPU starvation).
- **[monolith-backend/package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json)**:
  - Removed `"prebuild": "npm run lint"`.
  - Added `--cache` to `"lint"` and `"lint:ci"`.
  - Added `"roots": ["<rootDir>/apps", "<rootDir>/libs", "<rootDir>/test"]` and `"isolatedModules": true` to the `ts-jest` transform config.

### Validation & Measured Results
- **Frontend `npm test`**: **70/70 files, 240/240 tests passed** in **336.08s** (down from **419.33s** baseline — ~20% faster).
- **Frontend `npm run build`**: **passed** in **23s** (down from **60s**).
- **Frontend `npm run lint`**: **passed** (exit code 0; `.eslintcache` populated for subsequent incremental runs).
- **Backend `npm run test:unit`**: **65/65 suites, 687/687 tests passed** in **185.74s**.
- **Backend `npm run build`**: **passed** (`nest build` compiled without running `eslint --fix` first).

---

## Turn 14

### 👤 Prompt:

why the hell it redirects to this page
https://workflow-automation-topaz.vercel.app/billing/payment-result?txnRef=FP20261217152541605



This page doesn’t exist
It may have been moved, removed, or never existed.

404 NOT_FOUND

hkg1::9v598-1797521168285-3bb3f62cc09f

### 🤖 AI Output:

That `404 NOT_FOUND` (`hkg1::...`) came from **Vercel's edge router**, not React Router:

- The backend VNPay return handler in [payment.controller.ts](file:///c:/project/tlcn/workflow-automation/monolith-backend/libs/payment/src/presentation/http/payment.controller.ts#L159-L163) redirects the browser to `${FRONTEND_URL}/billing/payment-result?txnRef=...` (which is how the frontend verifies the order and then redirects to `/billing`).
- Because the frontend is a Vite SPA using `BrowserRouter` and had **no `vercel.json`**, any direct navigation or external redirect to `/billing/payment-result` (or `/billing`, `/workflows`, etc.) caused Vercel to look for a static file at that path and return a 404 instead of serving `index.html`.

### Fix Applied
- Added [vercel.json](file:///c:/project/tlcn/workflow-automation/frontend/vercel.json) with an SPA fallback rewrite:
  ```json
  {
    "rewrites": [
      {
        "source": "/(.*)",
        "destination": "/index.html"
      }
    ]
  }
  ```
- Verified `cd frontend; npm run build`: **passed** (exit code 0).

Once deployed to Vercel, `/billing/payment-result?txnRef=...` will load the React app, verify the order, and auto-redirect to `/billing`.

---

## Turn 15

### 👤 Prompt:

is the optimized package ealier ok?

### 🤖 AI Output:

Yes, both [frontend/package.json](file:///c:/project/tlcn/workflow-automation/frontend/package.json) and [monolith-backend/package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json) are safe for local dev, Vercel, Docker/Render, and GitHub Actions ([ci-pipeline.yml](file:///c:/project/tlcn/workflow-automation/.github/workflows/ci-pipeline.yml)).

I also tightened two small details after checking your CI workflow and `tsconfig.json`:
1. **`ts-jest` deprecation cleanup** ([monolith-backend/package.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/package.json#L106-L113)): Replaced `"isolatedModules": true` (already set in [tsconfig.json](file:///c:/project/tlcn/workflow-automation/monolith-backend/tsconfig.json#L7), which caused `ts-jest` deprecation warnings) with `"diagnostics": false` so Jest skips duplicate type-checking cleanly while CI's `lint` job runs `npx tsc --noEmit`.
2. **2-core CI safety** ([frontend/package.json](file:///c:/project/tlcn/workflow-automation/frontend/package.json#L11)): Set `--pool=threads --maxWorkers=2` so 2-vCPU GitHub Actions runners running `npm test -- --coverage` don't hit 5-second timeouts from CPU contention.
3. **No `package-lock.json` changes**: Only `scripts` and `jest` config were changed (no dependencies added or removed), so `npm ci` in CI, Vercel, and [Dockerfile](file:///c:/project/tlcn/workflow-automation/monolith-backend/Dockerfile) remains unchanged.

---

## Turn 16

### 👤 Prompt:

i mean are they actually improved?

### 🤖 AI Output:

Honestly: **builds improved a lot, lint improved moderately, and tests only improved ~20%** with config-only tweaks. Here are the exact measured numbers on your Windows machine:

| Command | Before | After | Verdict |
|---|---|---|---|
| **Frontend `npm run build`** | ~60s | **23s** (~2.6× faster) | **Big win** (dropped duplicate `prebuild` lint) |
| **Frontend `npm run lint`** | ~60s | **40s** (warm `--cache`) | **Moderate** (~33% faster; loading `typescript-eslint` plugins still takes ~30s on Windows) |
| **Frontend `npm test` (all 70 files)** | **419s** (~7m 6s) | **336s** (~5m 36s) | **Small (~20%)** — `jsdom` still boots 70 times |
| **Backend `npm run build`** | `lint` + `nest build` | **`nest build` only (~204s)** | Saves the full ESLint pass, though `webpack` compilation itself is still ~3.4m |
| **Backend `npm run test:unit` (65 suites)** | `ts-jest` w/ diagnostics | **185.7s (~3m 5s)** | **Modest** — `ts-jest` still runs the TS compiler per worker |

### Why tests & backend build are still minutes-long (and what actually gets a 5–10× jump)
Config-only tweaks hit hard ceilings without adding packages or fixing test cleanup:
1. **Frontend tests (336s → ~45–60s)**:
   - Replacing `jsdom` with **`happy-dom`** (lighter DOM implementation), **or** fixing the 16 test files that leak DOM/mock state so `--no-isolate` works (we measured **60.4s** with `--no-isolate`, 7× faster).
2. **Backend tests & build (185s / 204s → ~15–30s)**:
   - Replacing `ts-jest` and Nest's webpack builder with **SWC** (`@swc/jest` + `@swc/core`, and `nest build --builder swc`). `ts-jest` and `ts-loader`/webpack in TypeScript are inherently slow on a 14-library monorepo on Windows; SWC compiles in Rust in a few seconds.

If you want the **5–10×** speedup (installing `happy-dom` and/or `@swc/core` + `@swc/jest`), let me know and we can test them properly.

---


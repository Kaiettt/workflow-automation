# Independent CD Deployment

## Requirements

- The CD workflow supports automatic production deployment after successful CI for `master`.
- The CD workflow supports manual deployment through `workflow_dispatch`.
- Manual deployment exposes independent backend and frontend boolean inputs.
- Manual deployment exposes the branch or tag ref and defaults to `master`.
- Backend deploys only when backend is selected or the automatic CI event qualifies.
- Frontend deploys only when frontend is selected or the automatic CI event qualifies.
- Each deployment job continues to use the `production` GitHub environment protection gate.

## Acceptance Criteria

- AC-1: Automatic workflow run deployment remains gated on successful CI and a push event.
- AC-2: Manual backend-only selection deploys backend and skips frontend.
- AC-3: Manual frontend-only selection deploys frontend and skips backend.
- AC-4: Manual both selections deploy backend and frontend independently.
- AC-5: Manual no-selection run does not deploy either target.

## BDD Scenarios

- **ID-1 — Automatic deployment**
  - Given the CD workflow receives a successful CI `workflow_run` push event for `master`
  - When deployment starts
  - Then backend and frontend jobs both qualify.

- **ID-2 — Manual backend deployment**
  - Given a manual run with backend selected and frontend not selected
  - When deployment jobs are evaluated
  - Then only `deploy-backend-render` runs.

- **ID-3 — Manual frontend deployment**
  - Given a manual run with frontend selected and backend not selected
  - When deployment jobs are evaluated
  - Then only `deploy-frontend-vercel` runs.

- **ID-4 — Manual no-selection deployment**
  - Given a manual run with neither deployment selected
  - When deployment jobs are evaluated
  - Then neither deployment job runs.

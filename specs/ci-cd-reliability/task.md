# Tasks: CI/CD Reliability and Deployment Automation

## Approval gate

- [ ] Review and approve `spec.md` and `design.md` before implementation.

## Implementation

- [ ] Add health readiness behavior and focused tests for healthy and unavailable dependencies.
- [ ] Enable shutdown hooks and add lifecycle verification.
- [ ] Align CI Node.js versions to 22.
- [ ] Extend Trivy to scan the built image while retaining report-only behavior.
- [ ] Add aggregate `ci-ok` status with correct failure propagation.
- [ ] Add Dependabot and CodeQL configuration.
- [ ] Add/verify LCOV artifacts for backend and frontend coverage.
- [ ] Add Render then Vercel CD for successful `master` pushes, pinned to the CI-passed SHA.
- [ ] Document external setup for GitHub, Render, and Vercel.

## Validation evidence

- Not run. Record exact commands and results here during implementation.

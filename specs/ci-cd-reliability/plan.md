# Plan: CI/CD Reliability and Deployment Automation

## Goal

Address the CI/runtime mismatch and operational gaps identified in the CI review, then add optional quality analysis and production deployment automation once the required account configuration is available.

## Phase 1: Runtime and service reliability

1. Align CI Node.js with the Node 22 runtime used by `monolith-backend/Dockerfile` across lint, typecheck, and test jobs.
2. Add an API health endpoint that reports PostgreSQL and Redis connectivity using the existing module/provider boundaries where practical.
3. Enable NestJS shutdown hooks and verify graceful shutdown behavior for the API and BullMQ workers.
4. Add focused tests for health responses and shutdown lifecycle behavior.

## Phase 2: CI security and required status

1. Build the backend Docker image once and scan both the repository filesystem and built image with Trivy.
2. Review existing findings and dependency status before changing Trivy from report-only to a failing gate; record the severity policy and baseline handling.
3. Add an aggregate `ci-ok` job that summarizes required CI jobs, including failures and cancellations, so branch protection can use a stable check name.
4. Add Dependabot configuration for the frontend and backend npm projects, GitHub Actions, and Docker dependencies.
5. Add CodeQL analysis for the TypeScript codebase.

## Phase 3: Coverage artifacts

1. Confirm frontend and backend coverage artifacts are generated in LCOV format and that paths resolve correctly from the repository root.
2. Include backend integration-test coverage if the existing Jest setup can produce and merge it without changing test semantics.
3. Configure LCOV artifact paths so test coverage is available for CI review.

## Phase 4: Production deployment automation

1. Confirm the production branch, Render service, Vercel project/root directory, health URL, and required GitHub Environment secrets and variables.
2. Disable provider-side auto-deploy only after the GitHub workflows are ready to deploy the intended commit.
3. Add a `workflow_run` CD workflow that deploys the exact SHA that passed CI, deploys Render first, waits for a terminal status, and smoke-tests `/api/health`.
4. Deploy the frontend to Vercel only after the backend deploy and health check succeed.
5. Verify provider status values, timeout behavior, failure reporting, and rollback procedures against the configured services.

## Phase 5: Deployment and repository follow-ups

1. Review migration execution in `docker-entrypoint.sh`; if multiple instances are planned, move migrations to a single pre-deploy step before scaling.
2. Remove `frontend/Dockerfile` only after confirming no deployment or local workflow consumes it.
3. Document deployment prerequisites, required secrets, branch protection checks, and rollback steps.

## Validation

- Run affected backend and frontend lint, typecheck, tests, and builds after implementation.
- Validate workflow YAML and inspect the CI job dependency graph, artifact paths, permissions, and failure propagation.
- Validate health behavior with reachable and unavailable PostgreSQL/Redis dependencies.
- Exercise graceful shutdown with active BullMQ workers and confirm jobs are allowed to close cleanly.
- Exercise CI and CD failure paths before making the new checks required or disabling provider auto-deploy.

## Open decisions and prerequisites

- The health endpoint's exact response contract and whether it should be a liveness or readiness check must be agreed before implementation.
- Render/Vercel project identifiers, production URL, GitHub secrets, branch protection settings, and production branch need confirmation from the deployment owner.
- Trivy should remain report-only until current findings and an agreed blocking threshold are reviewed.
- Confirm whether integration coverage is required and whether the frontend Dockerfile is unused.

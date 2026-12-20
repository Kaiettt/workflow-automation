# Specification: CI/CD Reliability and Deployment Automation

## Scope

Improve CI runtime parity and backend operational readiness, then add security and quality automation and production deployment workflows. Production deployment targets the `master` branch, deploys Render before Vercel, and uses the SHA that completed CI successfully.

## Requirements and acceptance criteria

- **AC-01 Runtime parity:** Every Node.js setup step in CI uses Node 22, matching the backend Docker runtime.
- **AC-02 Readiness:** `GET /api/health` checks PostgreSQL and Redis and returns success only when both are reachable; an unavailable dependency produces HTTP 503.
- **AC-03 Graceful shutdown:** NestJS handles SIGTERM/SIGINT through shutdown hooks so providers and BullMQ workers can close cleanly.
- **AC-04 Image security:** CI scans the filesystem and built backend image with Trivy, reports HIGH/CRITICAL findings, and remains non-blocking initially.
- **AC-05 Stable CI status:** An aggregate `ci-ok` check reflects all required CI jobs and can be selected as the stable branch protection check.
- **AC-06 Dependency and code security:** Dependabot covers frontend/backend npm, GitHub Actions, and Docker; CodeQL analyzes TypeScript.
- **AC-07 Backend deployment:** After successful CI for a `master` push, CD requests a Render deployment, waits for success, and smoke-tests `/api/health`.
- **AC-08 Frontend deployment:** Vercel deploys the same CI-passed SHA only after backend deployment and smoke testing succeed.
- **AC-09 Operational guidance:** Repository documentation identifies required GitHub, Render, and Vercel setup and deployment rollback steps.

## BDD scenarios

### BDD-CI-01: Readiness succeeds

Given PostgreSQL and Redis are reachable, when a client requests `GET /api/health`, then the API returns HTTP 200 and a healthy status.

### BDD-CI-02: Readiness fails on dependency outage

Given either PostgreSQL or Redis is unreachable, when a client requests `GET /api/health`, then the API returns HTTP 503 and identifies the failing dependency without exposing credentials.

### BDD-CI-03: Process receives a termination signal

Given the API has initialized database, Redis, and BullMQ providers, when the process receives SIGTERM or SIGINT, then NestJS invokes provider shutdown hooks.

### BDD-CI-04: CI aggregate reports job failure

Given any required CI job fails or is cancelled, when the aggregate job completes, then `ci-ok` is not successful.

### BDD-CI-05: Production deploy follows successful CI

Given a push to `master` completes CI successfully, when CD runs, then Render is deployed and smoke-tested before Vercel deploys that same commit SHA.

### BDD-CI-06: Failed backend deploy blocks frontend

Given the Render deploy or health smoke test fails, when CD completes, then the Vercel deployment does not run and CD reports failure.

### BDD-CI-07: Non-production or failed CI does not deploy

Given CI fails or completes for a non-push event, when the workflow-run event is processed, then no production provider deploy is requested.

## Constraints

- Preserve the NestJS modular monolith and use existing database/Redis ownership boundaries.
- Do not expose connection strings, credentials, or raw provider errors from health responses.
- Keep Trivy report-only until the current baseline is reviewed.
- Provider auto-deploy must be disabled only after the owner has configured and verified the replacement CD workflow.

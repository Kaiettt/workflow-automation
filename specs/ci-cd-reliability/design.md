# Design: CI/CD Reliability and Deployment Automation

## Architecture

### Backend readiness and shutdown

Add a small API health provider/controller within the API application boundary. It checks PostgreSQL through the exported `PrismaService` and Redis through a readiness port owned and exported by the execution module. The port pings the Redis client owned by the existing BullMQ execution queue, so readiness checks the same configured Redis service as the workers without opening a separate connection. The response contains only dependency status and maps any failed check to HTTP 503. Avoid adding Terminus. Enable Nest shutdown hooks in `main.ts`; existing providers and BullMQ integrations remain responsible for their own close hooks.

### CI and quality analysis

- Change Node setup steps to 22.
- Build the backend image with a stable local tag, then run Trivy filesystem and image scans with HIGH/CRITICAL severity and exit code 0 for the initial baseline.
- Add `ci-ok` with `needs` covering lint/typecheck, backend/frontend tests, Docker validation, and security. Use `if: always()` and explicitly fail if any required job result is not success.
- Add Dependabot ecosystems and a TypeScript CodeQL workflow with least-privilege permissions.
- Retain LCOV coverage artifacts for tests; a separate static-analysis service is not part of CI.

### CD

Use a separate `workflow_run` workflow listening for completed CI runs on `master`. Deploy only if the source event was a successful push. Trigger Render with its API, poll to a terminal result, and call the configured production health URL. Then checkout the workflow run's `head_sha`, pull Vercel production settings, build, and deploy the prebuilt output. Protect production credentials with a GitHub Environment. Pin and validate Render API status handling before live use.

### Artifacts and setup guidance

Add the required GitHub configuration inventory to repository documentation, including secrets, variables, environment protection, branch protection, provider auto-deploy settings, and rollback verification. Do not add real credentials or project IDs to the repository.

## Test seams

- Unit test health dependency success/failure and HTTP status mapping.
- Test shutdown hook registration at bootstrap or a focused app lifecycle seam.
- Validate the aggregate job with both successful and failing/skipped dependency result combinations.
- Validate workflow YAML, permissions, ref pinning, event conditions, and deploy ordering through static review; live CD requires configured provider accounts.

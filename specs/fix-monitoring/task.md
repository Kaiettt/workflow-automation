# Execution Monitoring Bug Fixes

## Implementation and regression tests

| Scenario | Implementation and test seam | Red result |
|---|---|---|
| BDD-FM-01 | Scope terminal handling to execution events and snapshots. Verify consecutive node events through the backend controller and in-memory publisher, and through the frontend execution service. | Both streams stopped receiving updates after the first `node.completed`. |
| BDD-FM-02 | Map node lifecycle events explicitly and reconcile snapshots and events using node lifecycle timestamps. Verify through the execution cache utilities. | Missing-status failure and skip events became successful, an older terminal update replaced the latest result, and partial events erased timing. |
| BDD-FM-03 | Derive the canvas overlay from the selected execution. Verify live updates, history navigation, and snapshot reload through Version Detail with React Query and a controlled stream. | Nodes and edges from the previous run were still visible while the selected snapshot was pending. |
| BDD-FM-04 | Discard pending reconnect results after unsubscribe and validate the execution ID before merging. Verify via the service and cache tests. | A reconnect callback fired after unsubscribe, and an event from another execution modified the selected cache entry. |
| BDD-FM-05 | Share status normalization between the canvas and the table. Verify supported statuses and fallback rendering with the view, canvas, and table tests. | The table used `FAILED` for `RUNNING`. The table and canvas also used it for timeout and unfamiliar statuses. |
| BDD-FM-06 | Format elapsed duration from the stored millisecond value. Verify positive, zero, null, and missing values with the table tests. | Every fixture showed the start time in the Duration column. |

## Execution history status

| Scenario | Test seam | Red | Green |
|---|---|---|---|
| BDD-FM-07 | Version Detail with React Query and controlled SSE and HTTP responses | Overall status reached `FAILED` while the matching history row was still `RUNNING` for both update sources. | Both update sources changed the matching row to `FAILED` and left the other row at `RUNNING`. |
| BDD-FM-08 | Version Detail with a pending history request and an execution selection change | The previously failed row displayed `RUNNING` when the earlier response arrived. | The failed row retained `FAILED` through the selection change and the delayed response. The new history row from the response was rendered. |

Commands ran from `frontend`.

- `npm.cmd test -- src/features/workflow/pages/VersionDetailPage.test.tsx` reproduced the Red results above in two runs. BDD-FM-07 passed before the BDD-FM-08 Red run.
- `npm.cmd test -- src/features/workflow/pages/VersionDetailPage.test.tsx src/features/workflow/hooks/useExecution.test.tsx src/features/workflow/hooks/useExecutionMonitor.test.tsx src/features/workflow/hooks/useStartExecution.test.tsx src/features/workflow/utils/execution-cache.util.test.ts src/features/workflow/components/ExecutionHistoryList.test.tsx src/features/workflow/services/execution.service.test.ts` passed 30 tests in 7 files.
- `npm.cmd run build` passed ESLint, TypeScript, and the production build. ESLint reported three warnings in locally generated coverage files. Vite reported a chunk-size warning.

## Frontend verification

Run from `frontend`:

- `npm.cmd test -- src/features/workflow` passed 129 tests in 35 files.
- `npm.cmd test -- src/features/workflow/pages/VersionDetailPage.test.tsx src/features/workflow/utils/execution-cache.util.test.ts src/features/workflow/services/execution.service.test.ts src/features/workflow/components/version-detail/ExecutionNodeLogTable.test.tsx src/features/workflow/components/canvas/ExecutionCanvasNode.test.tsx src/features/workflow/utils/execution-view.util.test.ts` passed 40 tests in the final regression run, including BDD-FM-01 through BDD-FM-06.
- `npm.cmd run lint` and `node node_modules/typescript/bin/tsc -b` passed.
- `node node_modules/vite/bin/vite.js build` passed with a chunk-size warning.

## Backend verification

Run from `monolith-backend`:

- `npm.cmd test -- --runInBand test/unit/execution` passed 320 tests in 26 suites, including BDD-FM-01.
- `npm.cmd run test:e2e -- --runInBand test/e2e/execution/execution-async-api.e2e-spec.ts` passed all 3 HTTP tests after the fixture included the stream service and a session-access test double.
- `node node_modules/prisma/build/index.js generate --schema prisma/schema.prisma` regenerated the local Prisma Client from the current schema. The previous client was missing the billing models required by the backend lint and compiler.
- `npm.cmd run lint:ci` passed with the regenerated client.
- `node node_modules/typescript/bin/tsc --project tsconfig.build.json --noEmit --incremental false` passed.
- `node node_modules/@nestjs/cli/bin/nest.js build` compiled successfully.

## Backend node timeout reporting

| Scenario | Test seam | Red | Green |
|---|---|---|---|
| BDD-FM-09 | Workflow engine, HTTP transport, node log repository port, and live event publisher | An expired HTTP request recorded `FAILED` in the node log. | The node log and event carry `TIMEOUT`. The workflow finishes with `FAILED`. A partial response also retains the timeout code when its deadline expires. |
| BDD-FM-10 | LLM and Messenger adapter errors plus the HTTP workflow failure path | OpenAI, Anthropic, Gemini, and Messenger dropped the timeout code. Gemini also lost it when the SDK reported an abort after the deadline. | The adapters retain the timeout code with the expected retry policy. A connection reset still records and publishes `FAILED`. |

Commands ran from `monolith-backend`.

- `npm.cmd test -- --runInBand test/unit/execution/application/http-request-execution.spec.ts` reproduced the BDD-FM-09 failure.
- `npm.cmd test -- --runInBand test/unit/execution/infrastructure/llm-adapters.spec.ts test/unit/apps/packages.spec.ts` reproduced the missing timeout codes. `npm.cmd test -- --runInBand test/unit/execution/infrastructure/llm-adapters.spec.ts -t 'own deadline'` confirmed the Gemini deadline case.
- `npm.cmd test -- --runInBand test/unit/apps/safe-request.spec.ts -t 'partial response'` passed.
- `npm.cmd test -- --runInBand test/unit/execution test/unit/apps` passed 473 tests in 30 suites.
- `npm.cmd run test:e2e -- --runInBand test/e2e/execution/execution-async-api.e2e-spec.ts` passed 3 HTTP API tests.
- `npm.cmd run lint:ci` passed after formatting the new transport test.
- `node node_modules/typescript/bin/tsc --project tsconfig.build.json --noEmit --incremental false` passed.
- `node node_modules/@nestjs/cli/bin/nest.js build` compiled successfully.

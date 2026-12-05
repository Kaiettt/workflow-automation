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

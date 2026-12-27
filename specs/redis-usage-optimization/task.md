# Implementation tasks

- [x] Add focused regression tests for recovery cadence, heartbeat behavior, and health endpoint contracts.
- [x] Update wait recovery cadence and index the expired-lease query.
- [x] Keep one non-overlapping wait-lease heartbeat timer and remove per-node renewals.
- [x] Use Redis `PING` and expose separate liveness/readiness endpoints while retaining the legacy route.
- [x] Run focused tests, backend lint, and backend build; record actual results.

## Validation evidence

- `pnpm test -- --runInBand` — passed, 86 suites and 781 tests.
- Focused Jest tests — passed, 4 suites and 12 tests.
- Wait integration test — skipped because local PostgreSQL/Redis test configuration was unavailable.
- `pnpm exec prisma validate` — passed.
- `pnpm run build` — passed.
- Changed-file ESLint — passed.
- `pnpm run lint:ci` — still reports pre-existing Prettier errors in the independently modified `libs/designer/src/application/commands/publish-workflow.command.ts` at lines 39 and 51; that unrelated file was not changed.

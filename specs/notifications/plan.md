# Notifications implementation plan

1. Add notification schema and migration, domain/application contracts, Prisma repository, module, authenticated list/read endpoints, and user-scoped SSE.
2. Integrate idempotent notification creation with execution terminal outcomes and payment outbox processing.
3. Integrate notifications with effective subscription plan transitions, including scheduled lifecycle application.
4. Add frontend notification API, query hooks, SSE lifecycle, and header dropdown with lazy read-history paging and navigation.
5. Run focused tests, lint, type checks, and production builds for affected projects; record exact results in `task.md`.

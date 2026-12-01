# Task & Evidence: Subscription Billing Migration Repair

- [x] Add the missing timestamped migration that creates the billing enums, tables, indexes, and foreign keys before `20261128010000_subscription_plan_revision`.
- [x] Record fresh-database migration ordering in `[SCENARIO-SUB-MIG-01]`.
- [x] Validate the Prisma schema with `npx prisma validate` — passed.
- [x] Check whitespace with `git diff --check` — passed.
- [ ] Apply all migrations to a fresh PostgreSQL database and confirm the revision migration succeeds. Not run; no disposable PostgreSQL service was started.

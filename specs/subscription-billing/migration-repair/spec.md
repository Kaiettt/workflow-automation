# Subscription Billing Migration Repair

## Acceptance criteria

- **AC-1:** On a fresh PostgreSQL database, migrations create the subscription and payment tables before the later subscription-plan revision migration alters `subscription_plans`.
- **AC-2:** The creation migration matches the billing enums, columns, defaults, indexes, and relations in `monolith-backend/prisma/schema.prisma`, excluding `SubscriptionPlan.revision`, which is added by the following migration.

## BDD scenario

### [SCENARIO-SUB-MIG-01] Fresh database applies billing migrations in order

- **Given** a fresh PostgreSQL database with the existing core migrations applied
- **When** Prisma applies the subscription billing migrations in timestamp order
- **Then** it creates `subscription_plans`, `subscriptions`, `subscription_usages`, and `payment_orders`
- **And** the following revision migration adds `revision` to `subscription_plans` successfully.

CREATE TYPE "NotificationType" AS ENUM (
  'WORKFLOW_SUCCEEDED',
  'WORKFLOW_FAILED',
  'PAYMENT_SUCCEEDED',
  'PLAN_CHANGED'
);

CREATE TABLE "notifications" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(160) NOT NULL,
  "type" "NotificationType" NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "body" VARCHAR(1000) NOT NULL,
  "target_id" UUID,
  "read_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "notifications_user_id_idempotency_key_key" ON "notifications"("user_id", "idempotency_key");
CREATE INDEX "notifications_user_id_read_at_created_at_id_idx" ON "notifications"("user_id", "read_at", "created_at" DESC, "id" DESC);

ALTER TABLE "subscription_payment_fulfillments"
  ADD COLUMN "previous_plan_id" UUID,
  ADD COLUMN "plan_id" UUID;

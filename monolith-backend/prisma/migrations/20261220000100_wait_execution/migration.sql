ALTER TYPE "ExecutionStatus" ADD VALUE IF NOT EXISTS 'WAITING';
ALTER TABLE "executions"
 ADD COLUMN "wake_at" TIMESTAMPTZ,
 ADD COLUMN "wait_token" UUID,
 ADD COLUMN "wait_state" TEXT,
 ADD COLUMN "resume_lease" TIMESTAMPTZ,
 ALTER COLUMN "duration_ms" TYPE DOUBLE PRECISION;
CREATE INDEX "executions_status_wake_at_idx" ON "executions" ("status","wake_at");

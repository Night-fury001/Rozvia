ALTER TABLE "jobs" ADD COLUMN "reviewStatus" TEXT NOT NULL DEFAULT 'APPROVED';
ALTER TABLE "jobs" ADD COLUMN "reviewedBy" TEXT;
ALTER TABLE "jobs" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "jobs" ADD COLUMN "reviewNote" TEXT;
CREATE INDEX "jobs_reviewStatus_idx" ON "jobs"("reviewStatus");
-- Existing internal + imported jobs stay APPROVED (default). New/edited internal jobs are set PENDING in app code.

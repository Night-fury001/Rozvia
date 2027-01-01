ALTER TABLE "jobs" ADD COLUMN "jobField" TEXT, ADD COLUMN "eligibleDegrees" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
CREATE INDEX "jobs_jobField_idx" ON "jobs"("jobField");

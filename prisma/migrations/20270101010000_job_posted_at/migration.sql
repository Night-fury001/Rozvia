ALTER TABLE "jobs" ADD COLUMN "postedAt" TIMESTAMP(3);
UPDATE "jobs" SET "postedAt" = COALESCE("importedAt", "createdAt");
CREATE INDEX "jobs_postedAt_idx" ON "jobs"("postedAt");

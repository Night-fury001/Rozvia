ALTER TABLE "jobs" ADD COLUMN "sourceName" TEXT;
ALTER TABLE "jobs" ADD COLUMN "sourceUrl" TEXT;
ALTER TABLE "jobs" ADD COLUMN "externalId" TEXT;
ALTER TABLE "jobs" ADD COLUMN "importedAt" TIMESTAMP(3);
ALTER TABLE "jobs" ADD COLUMN "expiresAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "jobs_sourceName_externalId_key" ON "jobs"("sourceName", "externalId");
CREATE INDEX "jobs_sourceName_idx" ON "jobs"("sourceName");

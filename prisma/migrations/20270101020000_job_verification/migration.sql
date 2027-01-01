ALTER TABLE "jobs" ADD COLUMN "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED';
ALTER TABLE "jobs" ADD COLUMN "verifiedAt" TIMESTAMP(3);
ALTER TABLE "jobs" ADD COLUMN "verificationNote" TEXT;
UPDATE "jobs" j SET "verificationStatus" = 'VERIFIED', "verifiedAt" = NOW(),
  "verificationNote" = 'Company verified by Rozvia admin'
  FROM "companies" c WHERE j."companyId" = c."id" AND j."sourceName" IS NULL AND c."verifiedByAdmin" = true;
CREATE INDEX "jobs_verificationStatus_idx" ON "jobs"("verificationStatus");

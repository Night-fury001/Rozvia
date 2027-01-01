ALTER TABLE "achievements" ADD COLUMN "proofHash" TEXT, ADD COLUMN "autoScore" INTEGER, ADD COLUMN "autoNote" TEXT, ADD COLUMN "extractedText" TEXT;
CREATE INDEX "achievements_proofHash_idx" ON "achievements"("proofHash");

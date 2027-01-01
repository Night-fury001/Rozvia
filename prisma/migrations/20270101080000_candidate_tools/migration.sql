CREATE TABLE "resume_score_history" (
  "id" TEXT NOT NULL, "profileId" TEXT NOT NULL, "overall" INTEGER NOT NULL,
  "breakdown" JSONB NOT NULL, "strengths" JSONB NOT NULL, "tips" JSONB NOT NULL,
  "missingSkills" JSONB NOT NULL, "targetRole" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "resume_score_history_pkey" PRIMARY KEY ("id"));
CREATE TABLE "resume_drafts" (
  "id" TEXT NOT NULL, "profileId" TEXT NOT NULL, "title" TEXT NOT NULL DEFAULT 'My Resume',
  "template" TEXT NOT NULL DEFAULT 'classic', "data" JSONB NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "resume_drafts_pkey" PRIMARY KEY ("id"));
CREATE TABLE "mock_interviews" (
  "id" TEXT NOT NULL, "profileId" TEXT NOT NULL, "role" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'technical', "level" TEXT NOT NULL DEFAULT 'fresher',
  "questions" JSONB NOT NULL, "answers" JSONB NOT NULL, "overall" INTEGER NOT NULL,
  "breakdown" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mock_interviews_pkey" PRIMARY KEY ("id"));
CREATE INDEX "resume_score_history_profileId_idx" ON "resume_score_history"("profileId");
CREATE INDEX "resume_drafts_profileId_idx" ON "resume_drafts"("profileId");
CREATE INDEX "mock_interviews_profileId_idx" ON "mock_interviews"("profileId");
ALTER TABLE "resume_score_history" ADD CONSTRAINT "resume_score_history_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "job_seeker_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "resume_drafts" ADD CONSTRAINT "resume_drafts_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "job_seeker_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "mock_interviews" ADD CONSTRAINT "mock_interviews_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "job_seeker_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

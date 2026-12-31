-- Remove only the seeded artificial demo job/company/system owner.
-- Explicit dependent deletes first; FK cascades in schema cover the rest.
DELETE FROM "interviews" WHERE "applicationId" IN (
  SELECT a."id" FROM "applications" a JOIN "jobs" j ON j."id" = a."jobId"
  WHERE j."slug" = 'senior-full-stack-engineer-rozvia'
);
DELETE FROM "ai_analyses" WHERE "jobId" IN (
  SELECT "id" FROM "jobs" WHERE "slug" = 'senior-full-stack-engineer-rozvia'
) OR "applicationId" IN (
  SELECT a."id" FROM "applications" a JOIN "jobs" j ON j."id" = a."jobId"
  WHERE j."slug" = 'senior-full-stack-engineer-rozvia'
);
DELETE FROM "applications" WHERE "jobId" IN (
  SELECT "id" FROM "jobs" WHERE "slug" = 'senior-full-stack-engineer-rozvia'
);
DELETE FROM "saved_jobs" WHERE "jobId" IN (
  SELECT "id" FROM "jobs" WHERE "slug" = 'senior-full-stack-engineer-rozvia'
);
DELETE FROM "job_skills" WHERE "jobId" IN (
  SELECT "id" FROM "jobs" WHERE "slug" = 'senior-full-stack-engineer-rozvia'
);
DELETE FROM "jobs" WHERE "slug" = 'senior-full-stack-engineer-rozvia'
  AND "companyId" IN (SELECT "id" FROM "companies" WHERE "slug" = 'rozvia-technologies');
DELETE FROM "team_invites" WHERE "companyId" IN (
  SELECT "id" FROM "companies" WHERE "slug" = 'rozvia-technologies'
);
DELETE FROM "companies" WHERE "slug" = 'rozvia-technologies';
DELETE FROM "users" WHERE "email" = 'system@rozvia.invalid';

ALTER TABLE "users" ADD COLUMN "adminPermissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
UPDATE "users" SET "adminPermissions" = ARRAY['GENERAL_ADMIN'] WHERE "role"='ADMIN' AND "isSuperAdmin"=false AND ("adminLevel" IS NULL OR "adminLevel"='ADMIN');
UPDATE "users" SET "adminPermissions" = ARRAY['JOB_REVIEW','COMPANY_VERIFY','REPORTS'] WHERE "adminLevel"='MODERATOR';
UPDATE "users" SET "adminPermissions" = ARRAY['SUPPORT'] WHERE "adminLevel"='SUPPORT';

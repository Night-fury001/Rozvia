ALTER TABLE "users" ADD COLUMN "adminLevel" TEXT;
UPDATE "users" SET "adminLevel" = 'SUPER_ADMIN' WHERE "isSuperAdmin" = true;
UPDATE "users" SET "adminLevel" = 'ADMIN' WHERE "role" = 'ADMIN' AND "isSuperAdmin" = false;

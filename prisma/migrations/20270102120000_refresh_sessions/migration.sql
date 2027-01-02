CREATE TABLE "refresh_sessions" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "deviceClass" TEXT NOT NULL, "tokenHash" TEXT NOT NULL, "prevTokenHash" TEXT, "prevValidUntil" TIMESTAMP(3), "userAgent" TEXT, "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "refresh_sessions_tokenHash_key" ON "refresh_sessions"("tokenHash");
CREATE UNIQUE INDEX "refresh_sessions_prevTokenHash_key" ON "refresh_sessions"("prevTokenHash");
CREATE UNIQUE INDEX "refresh_sessions_userId_deviceClass_key" ON "refresh_sessions"("userId", "deviceClass");
CREATE INDEX "refresh_sessions_userId_idx" ON "refresh_sessions"("userId");
CREATE INDEX "refresh_sessions_expiresAt_idx" ON "refresh_sessions"("expiresAt");
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

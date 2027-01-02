CREATE TABLE "feedbacks" ("id" TEXT NOT NULL, "userId" TEXT, "name" TEXT, "email" TEXT, "category" TEXT, "rating" INTEGER, "message" TEXT NOT NULL, "pageUrl" TEXT, "imageName" TEXT, "imageMime" TEXT, "imageSize" INTEGER, "imageData" TEXT, "status" TEXT NOT NULL DEFAULT 'NEW', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("id"));
CREATE INDEX "feedbacks_status_idx" ON "feedbacks"("status");
CREATE INDEX "feedbacks_createdAt_idx" ON "feedbacks"("createdAt");
CREATE INDEX "feedbacks_userId_idx" ON "feedbacks"("userId");
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

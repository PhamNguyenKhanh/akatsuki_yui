-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'USER_ONLINE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "lastActivePath" VARCHAR(255),
ADD COLUMN "lastOnlineNotifiedAt" TIMESTAMP(3),
ADD COLUMN "lastSeenAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "User_lastSeenAt_idx" ON "User"("lastSeenAt");

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'STANDUP_BLOCKER';

-- CreateTable
CREATE TABLE IF NOT EXISTS "DailyStandup" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "standupDate" DATE NOT NULL,
    "yesterdaySummary" TEXT NOT NULL,
    "todayPlan" TEXT NOT NULL,
    "blockers" TEXT,
    "hasBlocker" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyStandup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DailyStandup_projectId_standupDate_idx" ON "DailyStandup"("projectId", "standupDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DailyStandup_userId_standupDate_idx" ON "DailyStandup"("userId", "standupDate");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "DailyStandup_projectId_userId_standupDate_key" ON "DailyStandup"("projectId", "userId", "standupDate");

-- AddForeignKey
ALTER TABLE "DailyStandup" ADD CONSTRAINT "DailyStandup_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyStandup" ADD CONSTRAINT "DailyStandup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

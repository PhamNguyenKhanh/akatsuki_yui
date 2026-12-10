-- CreateEnum
CREATE TYPE "GamificationBadgeCode" AS ENUM ('NIGHT_OWL', 'SPEEDRUNNER', 'CLUTCH_89', 'ONE_SHOT', 'GATEKEEPER', 'GOLD_TEAMMATE', 'SUBTASK_MASTER', 'FIREFIGHTER');

-- CreateEnum
CREATE TYPE "KudosSticker" AS ENUM ('BUG_HERO', 'TEAM_SUPPORT', 'GREAT_REVIEW', 'BRILLIANT_IDEA', 'THANK_YOU');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'KUDOS_RECEIVED';

-- AlterTable
ALTER TABLE "TaskSubtask" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "completedById" UUID;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "equippedBadgeCode" "GamificationBadgeCode";

-- CreateTable
CREATE TABLE "UserBadge" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "sprintId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "badgeCode" "GamificationBadgeCode" NOT NULL,
    "metricSummary" VARCHAR(255) NOT NULL,
    "metricValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamKudos" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "taskId" UUID,
    "senderId" UUID NOT NULL,
    "recipientId" UUID NOT NULL,
    "sticker" "KudosSticker" NOT NULL,
    "message" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamKudos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskSubtask_completedById_idx" ON "TaskSubtask"("completedById");

-- CreateIndex
CREATE INDEX "TaskSubtask_taskId_isCompleted_completedAt_idx" ON "TaskSubtask"("taskId", "isCompleted", "completedAt");

-- CreateIndex
CREATE INDEX "UserBadge_userId_awardedAt_idx" ON "UserBadge"("userId", "awardedAt" DESC);

-- CreateIndex
CREATE INDEX "UserBadge_projectId_sprintId_idx" ON "UserBadge"("projectId", "sprintId");

-- CreateIndex
CREATE UNIQUE INDEX "UserBadge_sprintId_userId_badgeCode_key" ON "UserBadge"("sprintId", "userId", "badgeCode");

-- CreateIndex
CREATE INDEX "TeamKudos_projectId_createdAt_idx" ON "TeamKudos"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TeamKudos_recipientId_createdAt_idx" ON "TeamKudos"("recipientId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TeamKudos_senderId_createdAt_idx" ON "TeamKudos"("senderId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TeamKudos_taskId_createdAt_idx" ON "TeamKudos"("taskId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "TaskSubtask" ADD CONSTRAINT "TaskSubtask_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamKudos" ADD CONSTRAINT "TeamKudos_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamKudos" ADD CONSTRAINT "TeamKudos_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamKudos" ADD CONSTRAINT "TeamKudos_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamKudos" ADD CONSTRAINT "TeamKudos_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

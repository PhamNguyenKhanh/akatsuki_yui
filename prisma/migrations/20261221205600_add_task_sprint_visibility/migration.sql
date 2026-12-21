-- AlterEnum
ALTER TYPE "TaskHistoryAction" ADD VALUE 'HIDDEN';
ALTER TYPE "TaskHistoryAction" ADD VALUE 'UNHIDDEN';

-- AlterTable
ALTER TABLE "Sprint" ADD COLUMN "hiddenAt" TIMESTAMP(3),
ADD COLUMN "hiddenById" UUID,
ADD COLUMN "isHidden" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "hiddenAt" TIMESTAMP(3),
ADD COLUMN "hiddenById" UUID,
ADD COLUMN "isHidden" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Sprint_projectId_isHidden_status_idx" ON "Sprint"("projectId", "isHidden", "status");

-- CreateIndex
CREATE INDEX "Sprint_hiddenById_idx" ON "Sprint"("hiddenById");

-- CreateIndex
CREATE INDEX "Task_projectId_isHidden_status_idx" ON "Task"("projectId", "isHidden", "status");

-- CreateIndex
CREATE INDEX "Task_hiddenById_idx" ON "Task"("hiddenById");

-- AddForeignKey
ALTER TABLE "Sprint" ADD CONSTRAINT "Sprint_hiddenById_fkey" FOREIGN KEY ("hiddenById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_hiddenById_fkey" FOREIGN KEY ("hiddenById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

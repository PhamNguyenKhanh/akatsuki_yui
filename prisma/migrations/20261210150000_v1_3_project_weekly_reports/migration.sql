-- CreateEnum
CREATE TYPE "WeeklyReportStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "ProjectWeeklyReport" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "updatedById" UUID,
    "title" VARCHAR(200) NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "baseBranch" VARCHAR(100) NOT NULL,
    "status" "WeeklyReportStatus" NOT NULL DEFAULT 'DRAFT',
    "markdownContent" TEXT NOT NULL,
    "zaloContent" TEXT NOT NULL,
    "reportPayload" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectWeeklyReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectWeeklyReport_projectId_status_fromDate_createdAt_idx" ON "ProjectWeeklyReport"("projectId", "status", "fromDate" DESC, "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ProjectWeeklyReport_projectId_createdAt_idx" ON "ProjectWeeklyReport"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ProjectWeeklyReport_createdById_idx" ON "ProjectWeeklyReport"("createdById");

-- AddForeignKey
ALTER TABLE "ProjectWeeklyReport" ADD CONSTRAINT "ProjectWeeklyReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectWeeklyReport" ADD CONSTRAINT "ProjectWeeklyReport_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectWeeklyReport" ADD CONSTRAINT "ProjectWeeklyReport_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "ProjectMinutesConfig" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "classCode" VARCHAR(80),
    "proposedTitle" VARCHAR(250),
    "supervisingLecturer" VARCHAR(150),
    "defaultLocation" VARCHAR(150),
    "studentRoster" JSONB NOT NULL DEFAULT '[]',
    "updatedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectMinutesConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingMinutes" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "meetingId" UUID,
    "createdById" UUID NOT NULL,
    "updatedById" UUID,
    "title" VARCHAR(250) NOT NULL,
    "fileName" VARCHAR(250) NOT NULL,
    "meetingDate" DATE NOT NULL,
    "startTime" VARCHAR(10) NOT NULL,
    "endTime" VARCHAR(10) NOT NULL,
    "durationText" VARCHAR(100) NOT NULL,
    "location" VARCHAR(200) NOT NULL,
    "supervisingLecturer" VARCHAR(150) NOT NULL,
    "students" JSONB NOT NULL DEFAULT '[]',
    "classCode" VARCHAR(80) NOT NULL,
    "proposedTitle" VARCHAR(250) NOT NULL,
    "guidanceContent" TEXT NOT NULL,
    "conclusion" TEXT NOT NULL,
    "lecturerSigner" VARCHAR(150) NOT NULL,
    "studentSigner" VARCHAR(150) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeetingMinutes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMinutesConfig_projectId_key" ON "ProjectMinutesConfig"("projectId");

-- CreateIndex
CREATE INDEX "MeetingMinutes_projectId_meetingDate_createdAt_idx" ON "MeetingMinutes"("projectId", "meetingDate" DESC, "createdAt" DESC);

-- CreateIndex
CREATE INDEX "MeetingMinutes_meetingId_idx" ON "MeetingMinutes"("meetingId");

-- AddForeignKey
ALTER TABLE "ProjectMinutesConfig" ADD CONSTRAINT "ProjectMinutesConfig_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMinutesConfig" ADD CONSTRAINT "ProjectMinutesConfig_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingMinutes" ADD CONSTRAINT "MeetingMinutes_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingMinutes" ADD CONSTRAINT "MeetingMinutes_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "ProjectMeeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingMinutes" ADD CONSTRAINT "MeetingMinutes_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingMinutes" ADD CONSTRAINT "MeetingMinutes_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

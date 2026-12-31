import "server-only";
import { notFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { projectMemberRepository } from "@/modules/project-members/member.repository";
import { parseProjectId } from "@/modules/authorization/project-access";
import {
  assertMinutesConfigWriteAccess,
  assertMinutesReadAccess,
  assertMinutesWriteAccess,
  canActorEditMinutes,
  canActorEditMinutesConfig,
  parseMinutesId,
} from "@/modules/minutes/minutes.access";
import { sanitizeMinutesFileName } from "@/modules/minutes/minutes.matcher";
import { minutesRepository } from "@/modules/minutes/minutes.repository";
import {
  meetingMinutesPayloadSchema,
  upsertProjectMinutesConfigSchema,
  type MeetingMinutesPayloadInput,
  type UpsertProjectMinutesConfigInput,
} from "@/modules/minutes/minutes.schema";
import type {
  MeetingMinutesDTO,
  ProjectMinutesBundleDTO,
  ProjectMinutesConfigDTO,
} from "@/modules/minutes/minutes.types";
import type { AuthContext } from "@/types/auth";

export async function getProjectMinutesBundleService(
  actor: AuthContext,
  projectId: string
): Promise<ProjectMinutesBundleDTO> {
  const validProjectId = parseProjectId(projectId);
  const project = await assertMinutesReadAccess(actor, validProjectId);

  const projectMeta = await prisma.project.findUnique({
    where: { id: validProjectId },
    select: {
      id: true,
      name: true,
      instructor: {
        select: {
          fullName: true,
        },
      },
    },
  });

  if (!projectMeta) {
    throw notFoundError("Không tìm thấy Project.");
  }

  const [config, minutesList, meetings, members] = await Promise.all([
    minutesRepository.findConfigByProjectId(validProjectId, {
      proposedTitle: projectMeta.name,
      supervisingLecturer: projectMeta.instructor?.fullName ?? "",
    }),
    minutesRepository.listByProject(validProjectId),
    minutesRepository.listMeetingOptions(validProjectId),
    projectMemberRepository.listByProject(validProjectId, { includeHistory: false }),
  ]);

  return {
    projectId: validProjectId,
    projectName: projectMeta.name,
    instructorName: projectMeta.instructor?.fullName ?? null,
    config,
    minutesList,
    meetings,
    members: members.map((member) => ({
      userId: member.userId,
      fullName: member.user.fullName,
      email: member.user.email,
      projectRole: member.projectRole,
    })),
    capabilities: {
      canEditMinutes: canActorEditMinutes(actor, project),
      canEditConfig: canActorEditMinutesConfig(actor, project),
    },
  };
}

export async function upsertProjectMinutesConfigService(
  actor: AuthContext,
  projectId: string,
  rawInput: UpsertProjectMinutesConfigInput
): Promise<ProjectMinutesConfigDTO> {
  const validProjectId = parseProjectId(projectId);
  const input = upsertProjectMinutesConfigSchema.parse(rawInput);

  await assertMinutesConfigWriteAccess(actor, validProjectId);

  return minutesRepository.upsertConfig(validProjectId, actor.userId, {
    classCode: input.classCode,
    proposedTitle: input.proposedTitle,
    supervisingLecturer: input.supervisingLecturer,
    defaultLocation: input.defaultLocation || "Meeting Online",
    studentRoster: input.studentRoster,
  });
}

export async function createMeetingMinutesService(
  actor: AuthContext,
  projectId: string,
  rawInput: MeetingMinutesPayloadInput
): Promise<MeetingMinutesDTO> {
  const validProjectId = parseProjectId(projectId);
  const input = meetingMinutesPayloadSchema.parse(rawInput);

  await assertMinutesWriteAccess(actor, validProjectId);

  if (input.meetingId) {
    const meeting = await prisma.projectMeeting.findFirst({
      where: { id: input.meetingId, projectId: validProjectId },
      select: { id: true },
    });
    if (!meeting) {
      throw notFoundError("Không tìm thấy cuộc họp thuộc Project này.");
    }
  }

  return minutesRepository.create({
    projectId: validProjectId,
    meetingId: input.meetingId ?? null,
    createdById: actor.userId,
    title: input.title,
    fileName: sanitizeMinutesFileName(input.fileName),
    meetingDate: new Date(`${input.meetingDate}T00:00:00.000Z`),
    startTime: input.startTime,
    endTime: input.endTime,
    durationText: input.durationText,
    location: input.location,
    supervisingLecturer: input.supervisingLecturer,
    students: input.students,
    classCode: input.classCode,
    proposedTitle: input.proposedTitle,
    guidanceContent: input.guidanceContent,
    conclusion: input.conclusion,
    lecturerSigner: input.lecturerSigner,
    studentSigner: input.studentSigner,
  });
}

export async function updateMeetingMinutesService(
  actor: AuthContext,
  projectId: string,
  minutesId: string,
  rawInput: MeetingMinutesPayloadInput
): Promise<MeetingMinutesDTO> {
  const validProjectId = parseProjectId(projectId);
  const validMinutesId = parseMinutesId(minutesId);
  const input = meetingMinutesPayloadSchema.parse(rawInput);

  await assertMinutesWriteAccess(actor, validProjectId);

  const existing = await minutesRepository.findById(validMinutesId);
  if (!existing || existing.projectId !== validProjectId) {
    throw notFoundError("Không tìm thấy biên bản họp.");
  }

  if (input.meetingId) {
    const meeting = await prisma.projectMeeting.findFirst({
      where: { id: input.meetingId, projectId: validProjectId },
      select: { id: true },
    });
    if (!meeting) {
      throw notFoundError("Không tìm thấy cuộc họp thuộc Project này.");
    }
  }

  return minutesRepository.update(validMinutesId, actor.userId, {
    meetingId: input.meetingId ?? null,
    title: input.title,
    fileName: sanitizeMinutesFileName(input.fileName),
    meetingDate: new Date(`${input.meetingDate}T00:00:00.000Z`),
    startTime: input.startTime,
    endTime: input.endTime,
    durationText: input.durationText,
    location: input.location,
    supervisingLecturer: input.supervisingLecturer,
    students: input.students,
    classCode: input.classCode,
    proposedTitle: input.proposedTitle,
    guidanceContent: input.guidanceContent,
    conclusion: input.conclusion,
    lecturerSigner: input.lecturerSigner,
    studentSigner: input.studentSigner,
  });
}

export async function deleteMeetingMinutesService(
  actor: AuthContext,
  projectId: string,
  minutesId: string
): Promise<{ id: string; projectId: string }> {
  const validProjectId = parseProjectId(projectId);
  const validMinutesId = parseMinutesId(minutesId);

  await assertMinutesWriteAccess(actor, validProjectId);

  const existing = await minutesRepository.findById(validMinutesId);
  if (!existing || existing.projectId !== validProjectId) {
    throw notFoundError("Không tìm thấy biên bản họp.");
  }

  await minutesRepository.delete(validMinutesId);
  return { id: validMinutesId, projectId: validProjectId };
}

export async function getMeetingMinutesForExportService(
  actor: AuthContext,
  projectId: string,
  minutesId: string
): Promise<MeetingMinutesDTO> {
  const validProjectId = parseProjectId(projectId);
  const validMinutesId = parseMinutesId(minutesId);

  await assertMinutesReadAccess(actor, validProjectId);

  const existing = await minutesRepository.findById(validMinutesId);
  if (!existing || existing.projectId !== validProjectId) {
    throw notFoundError("Không tìm thấy biên bản họp.");
  }

  return existing;
}

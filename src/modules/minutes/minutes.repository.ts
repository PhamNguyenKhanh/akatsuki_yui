import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatPgDateYmd } from "@/lib/timezone";
import { minutesToHhmm } from "@/modules/schedule/schedule.types";
import type {
  MeetingMinutesDTO,
  MinutesMeetingOptionDTO,
  MinutesStudentEntry,
  ProjectMinutesConfigDTO,
} from "@/modules/minutes/minutes.types";

function parseStudentArray(raw: unknown): MinutesStudentEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      userId: typeof item.userId === "string" ? item.userId : null,
      fullName: typeof item.fullName === "string" ? item.fullName : "",
      studentCode: typeof item.studentCode === "string" ? item.studentCode : "",
    }))
    .filter((item) => item.fullName.trim().length > 0);
}

const meetingMinutesSelect = {
  id: true,
  projectId: true,
  meetingId: true,
  title: true,
  fileName: true,
  meetingDate: true,
  startTime: true,
  endTime: true,
  durationText: true,
  location: true,
  supervisingLecturer: true,
  students: true,
  classCode: true,
  proposedTitle: true,
  guidanceContent: true,
  conclusion: true,
  lecturerSigner: true,
  studentSigner: true,
  createdAt: true,
  updatedAt: true,
  meeting: {
    select: {
      title: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
  updatedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} satisfies Prisma.MeetingMinutesSelect;

function mapMeetingMinutes(
  row: Prisma.MeetingMinutesGetPayload<{ select: typeof meetingMinutesSelect }>
): MeetingMinutesDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    meetingId: row.meetingId,
    meetingTitle: row.meeting?.title ?? null,
    title: row.title,
    fileName: row.fileName,
    meetingDate: formatPgDateYmd(row.meetingDate),
    startTime: row.startTime,
    endTime: row.endTime,
    durationText: row.durationText,
    location: row.location,
    supervisingLecturer: row.supervisingLecturer,
    students: parseStudentArray(row.students),
    classCode: row.classCode,
    proposedTitle: row.proposedTitle,
    guidanceContent: row.guidanceContent,
    conclusion: row.conclusion,
    lecturerSigner: row.lecturerSigner,
    studentSigner: row.studentSigner,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const minutesRepository = {
  async findConfigByProjectId(
    projectId: string,
    defaultValues: {
      proposedTitle: string;
      supervisingLecturer: string;
    },
    tx: Prisma.TransactionClient = prisma
  ): Promise<ProjectMinutesConfigDTO> {
    const row = await tx.projectMinutesConfig.findUnique({
      where: { projectId },
    });

    if (!row) {
      return {
        id: null,
        projectId,
        classCode: "",
        proposedTitle: defaultValues.proposedTitle,
        supervisingLecturer: defaultValues.supervisingLecturer,
        defaultLocation: "Meeting Online",
        studentRoster: [],
        updatedAt: null,
      };
    }

    return {
      id: row.id,
      projectId: row.projectId,
      classCode: row.classCode ?? "",
      proposedTitle: row.proposedTitle || defaultValues.proposedTitle,
      supervisingLecturer: row.supervisingLecturer || defaultValues.supervisingLecturer,
      defaultLocation: row.defaultLocation || "Meeting Online",
      studentRoster: parseStudentArray(row.studentRoster),
      updatedAt: row.updatedAt.toISOString(),
    };
  },

  async upsertConfig(
    projectId: string,
    updatedById: string,
    data: {
      classCode: string;
      proposedTitle: string;
      supervisingLecturer: string;
      defaultLocation: string;
      studentRoster: MinutesStudentEntry[];
    },
    tx: Prisma.TransactionClient = prisma
  ): Promise<ProjectMinutesConfigDTO> {
    const row = await tx.projectMinutesConfig.upsert({
      where: { projectId },
      create: {
        projectId,
        classCode: data.classCode || null,
        proposedTitle: data.proposedTitle || null,
        supervisingLecturer: data.supervisingLecturer || null,
        defaultLocation: data.defaultLocation || "Meeting Online",
        studentRoster: data.studentRoster as unknown as Prisma.InputJsonValue,
        updatedById,
      },
      update: {
        classCode: data.classCode || null,
        proposedTitle: data.proposedTitle || null,
        supervisingLecturer: data.supervisingLecturer || null,
        defaultLocation: data.defaultLocation || "Meeting Online",
        studentRoster: data.studentRoster as unknown as Prisma.InputJsonValue,
        updatedById,
      },
    });

    return {
      id: row.id,
      projectId: row.projectId,
      classCode: row.classCode ?? "",
      proposedTitle: row.proposedTitle ?? "",
      supervisingLecturer: row.supervisingLecturer ?? "",
      defaultLocation: row.defaultLocation ?? "Meeting Online",
      studentRoster: parseStudentArray(row.studentRoster),
      updatedAt: row.updatedAt.toISOString(),
    };
  },

  async listByProject(
    projectId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MeetingMinutesDTO[]> {
    const rows = await tx.meetingMinutes.findMany({
      where: { projectId },
      select: meetingMinutesSelect,
      orderBy: [{ meetingDate: "desc" }, { createdAt: "desc" }],
    });
    return rows.map(mapMeetingMinutes);
  },

  async findById(
    minutesId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MeetingMinutesDTO | null> {
    const row = await tx.meetingMinutes.findUnique({
      where: { id: minutesId },
      select: meetingMinutesSelect,
    });
    return row ? mapMeetingMinutes(row) : null;
  },

  async create(
    data: {
      projectId: string;
      meetingId: string | null;
      createdById: string;
      title: string;
      fileName: string;
      meetingDate: Date;
      startTime: string;
      endTime: string;
      durationText: string;
      location: string;
      supervisingLecturer: string;
      students: MinutesStudentEntry[];
      classCode: string;
      proposedTitle: string;
      guidanceContent: string;
      conclusion: string;
      lecturerSigner: string;
      studentSigner: string;
    },
    tx: Prisma.TransactionClient = prisma
  ): Promise<MeetingMinutesDTO> {
    const row = await tx.meetingMinutes.create({
      data: {
        projectId: data.projectId,
        meetingId: data.meetingId,
        createdById: data.createdById,
        updatedById: data.createdById,
        title: data.title,
        fileName: data.fileName,
        meetingDate: data.meetingDate,
        startTime: data.startTime,
        endTime: data.endTime,
        durationText: data.durationText,
        location: data.location,
        supervisingLecturer: data.supervisingLecturer,
        students: data.students as unknown as Prisma.InputJsonValue,
        classCode: data.classCode,
        proposedTitle: data.proposedTitle,
        guidanceContent: data.guidanceContent,
        conclusion: data.conclusion,
        lecturerSigner: data.lecturerSigner,
        studentSigner: data.studentSigner,
      },
      select: meetingMinutesSelect,
    });
    return mapMeetingMinutes(row);
  },

  async update(
    minutesId: string,
    updatedById: string,
    data: {
      meetingId: string | null;
      title: string;
      fileName: string;
      meetingDate: Date;
      startTime: string;
      endTime: string;
      durationText: string;
      location: string;
      supervisingLecturer: string;
      students: MinutesStudentEntry[];
      classCode: string;
      proposedTitle: string;
      guidanceContent: string;
      conclusion: string;
      lecturerSigner: string;
      studentSigner: string;
    },
    tx: Prisma.TransactionClient = prisma
  ): Promise<MeetingMinutesDTO> {
    const row = await tx.meetingMinutes.update({
      where: { id: minutesId },
      data: {
        meetingId: data.meetingId,
        updatedById,
        title: data.title,
        fileName: data.fileName,
        meetingDate: data.meetingDate,
        startTime: data.startTime,
        endTime: data.endTime,
        durationText: data.durationText,
        location: data.location,
        supervisingLecturer: data.supervisingLecturer,
        students: data.students as unknown as Prisma.InputJsonValue,
        classCode: data.classCode,
        proposedTitle: data.proposedTitle,
        guidanceContent: data.guidanceContent,
        conclusion: data.conclusion,
        lecturerSigner: data.lecturerSigner,
        studentSigner: data.studentSigner,
      },
      select: meetingMinutesSelect,
    });
    return mapMeetingMinutes(row);
  },

  async delete(minutesId: string, tx: Prisma.TransactionClient = prisma): Promise<void> {
    await tx.meetingMinutes.delete({
      where: { id: minutesId },
    });
  },

  async listMeetingOptions(
    projectId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<MinutesMeetingOptionDTO[]> {
    const rows = await tx.projectMeeting.findMany({
      where: {
        projectId,
        status: { not: "CANCELLED" },
      },
      select: {
        id: true,
        title: true,
        date: true,
        startMinute: true,
        endMinute: true,
        meetUrl: true,
        meetLink: {
          select: {
            label: true,
          },
        },
        participants: {
          select: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: [{ date: "desc" }, { startMinute: "desc" }],
    });

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      date: formatPgDateYmd(row.date),
      startTime: minutesToHhmm(row.startMinute),
      endTime: minutesToHhmm(row.endMinute),
      startMinute: row.startMinute,
      endMinute: row.endMinute,
      meetUrl: row.meetUrl,
      locationLabel: row.meetLink?.label ?? null,
      participants: row.participants.map((p) => ({
        userId: p.user.id,
        fullName: p.user.fullName,
        email: p.user.email,
      })),
    }));
  },
};

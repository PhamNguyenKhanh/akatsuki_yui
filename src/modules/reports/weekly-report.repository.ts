import "server-only";
import { Prisma, SprintStatus, WeeklyReportStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const weeklyReportSelect = {
  id: true,
  projectId: true,
  title: true,
  fromDate: true,
  toDate: true,
  baseBranch: true,
  status: true,
  markdownContent: true,
  zaloContent: true,
  reportPayload: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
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
} satisfies Prisma.ProjectWeeklyReportSelect;

export type WeeklyReportRow = Prisma.ProjectWeeklyReportGetPayload<{
  select: typeof weeklyReportSelect;
}>;

export const weeklyReportTaskPreviewSelect = {
  id: true,
  title: true,
  status: true,
  priority: true,
  deadline: true,
  completedAt: true,
  estimateHours: true,
  progressNotes: true,
  sprintId: true,
  assignees: {
    where: { removedAt: null },
    orderBy: [{ assignedAt: "asc" as const }],
    select: {
      user: {
        select: { fullName: true },
      },
    },
  },
  subtasks: {
    select: { isCompleted: true },
  },
  dependencies: {
    select: {
      dependsOnTask: {
        select: { status: true },
      },
    },
  },
} satisfies Prisma.TaskSelect;

export type WeeklyReportTaskPreviewRow = Prisma.TaskGetPayload<{
  select: typeof weeklyReportTaskPreviewSelect;
}>;

export const weeklyReportRepository = {
  findProjectForPreview(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        name: true,
        status: true,
        repositoryUrl: true,
      },
    });
  },

  findProjectStatus(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, status: true },
    });
  },

  findProjectSummary(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, status: true },
    });
  },

  findActiveSprintForPreview(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.sprint.findFirst({
      where: {
        projectId,
        status: SprintStatus.ACTIVE,
      },
      select: {
        id: true,
        name: true,
      },
    });
  },

  findTasksForPreview(
    projectId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<WeeklyReportTaskPreviewRow[]> {
    return tx.task.findMany({
      where: { projectId },
      orderBy: [{ deadline: "asc" }, { createdAt: "asc" }],
      select: weeklyReportTaskPreviewSelect,
    });
  },

  listByProject(
    projectId: string,
    options: { publishedOnly: boolean },
    tx: Prisma.TransactionClient = prisma
  ): Promise<WeeklyReportRow[]> {
    return tx.projectWeeklyReport.findMany({
      where: {
        projectId,
        ...(options.publishedOnly ? { status: WeeklyReportStatus.PUBLISHED } : {}),
      },
      orderBy: [{ fromDate: "desc" }, { createdAt: "desc" }],
      take: 52,
      select: weeklyReportSelect,
    });
  },

  findByIdInProject(reportId: string, projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.projectWeeklyReport.findFirst({
      where: { id: reportId, projectId },
      select: { id: true, title: true, status: true, publishedAt: true },
    });
  },

  create(
    data: Prisma.ProjectWeeklyReportUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<WeeklyReportRow> {
    return tx.projectWeeklyReport.create({
      data,
      select: weeklyReportSelect,
    });
  },

  update(
    id: string,
    data: Prisma.ProjectWeeklyReportUncheckedUpdateInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<WeeklyReportRow> {
    return tx.projectWeeklyReport.update({
      where: { id },
      data,
      select: weeklyReportSelect,
    });
  },

  delete(id: string, tx: Prisma.TransactionClient = prisma) {
    return tx.projectWeeklyReport.delete({
      where: { id },
    });
  },

  createActivityLog(
    data: Prisma.ActivityLogUncheckedCreateInput,
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.activityLog.create({ data });
  },
};

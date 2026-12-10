import "server-only";
import {
  Prisma,
  ProjectStatus,
  SprintStatus,
  TaskPriority,
  TaskStatus,
  WeeklyReportStatus,
} from "@prisma/client";
import { badRequestError, conflictError, forbiddenError, notFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import {
  addDaysToYmd,
  formatHcmYmd,
  formatPgDateYmd,
  hcmEndOfDay,
  parseHcmDateBounds,
} from "@/lib/timezone";
import { uuidSchema } from "@/lib/validations/common";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import {
  assertProjectReadAccess,
  isWorkspaceAdmin,
  parseProjectId,
} from "@/modules/projects/project.access";
import { fetchWeeklyGitHubPullRequests } from "@/modules/reports/weekly-report.github";
import {
  buildDefaultWeeklyReportTitle,
  formatWeeklyReportMarkdown,
  formatWeeklyReportZalo,
  type WeeklyReportPayloadDTO,
  type WeeklyReportTaskItem,
} from "@/modules/reports/weekly-report.parser";
import {
  saveWeeklyReportSchema,
  updateWeeklyReportSchema,
  weeklyReportGenerateQuerySchema,
  type SaveWeeklyReportInput,
  type UpdateWeeklyReportInput,
} from "@/modules/reports/weekly-report.schema";
import { computeIsTaskOverdue } from "@/modules/tasks/task.repository";
import { formatTaskCode } from "@/modules/tasks/task.schema";
import type { AuthContext } from "@/types/auth";

export interface SavedWeeklyReportDTO {
  id: string;
  projectId: string;
  title: string;
  fromDate: string;
  toDate: string;
  baseBranch: string;
  status: WeeklyReportStatus;
  markdownContent: string;
  zaloContent: string;
  reportPayload: WeeklyReportPayloadDTO | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    fullName: string;
  };
  updatedBy: {
    id: string;
    fullName: string;
  } | null;
}

export interface GeneratedWeeklyReportPreviewDTO {
  defaultTitle: string;
  fromDate: string;
  toDate: string;
  baseBranch: string;
  markdownReport: string;
  zaloReport: string;
  payload: WeeklyReportPayloadDTO;
}

const weeklyReportSelect = {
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

function mapSavedWeeklyReport(
  row: Prisma.ProjectWeeklyReportGetPayload<{ select: typeof weeklyReportSelect }>
): SavedWeeklyReportDTO {
  const payload =
    row.reportPayload && typeof row.reportPayload === "object" && !Array.isArray(row.reportPayload)
      ? (row.reportPayload as unknown as WeeklyReportPayloadDTO)
      : null;

  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    fromDate: formatPgDateYmd(row.fromDate),
    toDate: formatPgDateYmd(row.toDate),
    baseBranch: row.baseBranch,
    status: row.status,
    markdownContent: row.markdownContent,
    zaloContent: row.zaloContent,
    reportPayload: payload,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  };
}

function assertAdminWeeklyReportAccess(actor: AuthContext): void {
  assertPermission(actor, PERMISSIONS.REPORT_READ);
  if (!isWorkspaceAdmin(actor)) {
    throw forbiddenError(
      "Chỉ quản trị viên (ADMIN) mới có quyền tổng hợp từ GitHub API và quản lý xuất bản Báo cáo tuần."
    );
  }
}

function parseWeeklyReportId(reportId: string): string {
  const parsed = uuidSchema.safeParse(reportId);
  if (!parsed.success) {
    throw badRequestError("Report ID không đúng định dạng UUID.", [
      { field: "reportId", message: "Report ID không hợp lệ." },
    ]);
  }
  return parsed.data;
}

function truncateNote(note: string | null | undefined, maxLen = 120): string | null {
  if (!note) return null;
  const singleLine = note.replace(/\s+/g, " ").trim();
  if (!singleLine) return null;
  if (singleLine.length <= maxLen) return singleLine;
  return `${singleLine.slice(0, maxLen - 1).trimEnd()}…`;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

/**
 * Generates an on-demand Weekly Report preview combining GitHub merged PRs and DB Tasks.
 * Strictly restricted to Workspace ADMIN to protect `GITHUB_TOKEN` rate limits.
 */
export async function generateWeeklyReportPreviewService(
  actor: AuthContext,
  projectId: string,
  rawQuery: unknown,
  options?: {
    fetchImpl?: typeof fetch;
    githubToken?: string | undefined;
    now?: Date;
  }
): Promise<GeneratedWeeklyReportPreviewDTO> {
  assertAdminWeeklyReportAccess(actor);
  const validProjectId = parseProjectId(projectId);

  const parsedQuery = weeklyReportGenerateQuerySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    throw badRequestError(
      parsedQuery.error.issues[0]?.message ?? "Tham số tổng hợp Báo cáo tuần không hợp lệ.",
      parsedQuery.error.issues.map((issue) => ({
        field: issue.path.join(".") || "query",
        message: issue.message,
      }))
    );
  }

  const query = parsedQuery.data;
  const project = await prisma.project.findUnique({
    where: { id: validProjectId },
    select: {
      id: true,
      name: true,
      status: true,
      repositoryUrl: true,
    },
  });

  if (!project) {
    throw notFoundError("Không tìm thấy Project yêu cầu.");
  }

  const now = options?.now ?? new Date();
  const { fromUtc, toUtc } = parseHcmDateBounds(query.from, query.to);
  const nextWeekEndUtc = hcmEndOfDay(addDaysToYmd(query.to, 7));

  const [githubResult, activeSprint, rawTasks] = await Promise.all([
    fetchWeeklyGitHubPullRequests({
      repositoryUrl: project.repositoryUrl,
      fromUtc,
      toUtc,
      baseBranch: query.baseBranch,
      excludePromotionMerges: query.excludePromotionMerges,
      ...(options && "githubToken" in options ? { githubToken: options.githubToken } : {}),
      ...(options?.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    }),
    prisma.sprint.findFirst({
      where: {
        projectId: validProjectId,
        status: SprintStatus.ACTIVE,
      },
      select: {
        id: true,
        name: true,
      },
    }),
    prisma.task.findMany({
      where: { projectId: validProjectId },
      orderBy: [{ deadline: "asc" }, { createdAt: "asc" }],
      select: {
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
          orderBy: [{ assignedAt: "asc" }],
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
      },
    }),
  ]);

  let activeSprintSummary: WeeklyReportPayloadDTO["activeSprint"] = null;
  if (activeSprint) {
    const sprintTasks = rawTasks.filter((t) => t.sprintId === activeSprint.id);
    const doneCount = sprintTasks.filter((t) => t.status === TaskStatus.DONE).length;
    const totalCount = sprintTasks.length;
    activeSprintSummary = {
      id: activeSprint.id,
      name: activeSprint.name,
      doneCount,
      totalCount,
      progressPercent: totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0,
    };
  }

  const completedInWindow: WeeklyReportTaskItem[] = [];
  const inProgressOrReview: WeeklyReportTaskItem[] = [];
  const blockersAndOverdue: WeeklyReportTaskItem[] = [];
  const nextWeekCandidates: Array<WeeklyReportTaskItem & { priorityWeight: number }> = [];

  let completedPlannedEstimateHours = 0;
  let completedWithEstimateCount = 0;
  let inProgressCount = 0;
  let reviewCount = 0;
  let overdueCount = 0;
  let blockedCount = 0;

  for (const row of rawTasks) {
    const blockedByCount = row.dependencies.filter(
      (d) => d.dependsOnTask.status !== TaskStatus.DONE
    ).length;
    const isOverdue = computeIsTaskOverdue(row.status, row.deadline, now);
    const subtaskTotal = row.subtasks.length;
    const subtaskCompleted = row.subtasks.filter((s) => s.isCompleted).length;

    const item: WeeklyReportTaskItem = {
      id: row.id,
      code: formatTaskCode(row.id),
      title: row.title,
      status: row.status,
      priority: row.priority,
      assigneeNames: row.assignees.map((a) => a.user.fullName),
      deadlineYmd: formatHcmYmd(row.deadline),
      completedAtIso: row.completedAt ? row.completedAt.toISOString() : null,
      estimateHours: row.estimateHours,
      subtaskTotal,
      subtaskCompleted,
      isOverdue,
      blockedByCount,
      progressNoteSnippet: truncateNote(row.progressNotes),
    };

    if (
      row.status === TaskStatus.DONE &&
      row.completedAt &&
      row.completedAt >= fromUtc &&
      row.completedAt <= toUtc
    ) {
      completedInWindow.push(item);
      if (typeof row.estimateHours === "number" && Number.isFinite(row.estimateHours)) {
        completedPlannedEstimateHours += row.estimateHours;
        completedWithEstimateCount += 1;
      }
    }

    if (row.status === TaskStatus.IN_PROGRESS || row.status === TaskStatus.REVIEW) {
      inProgressOrReview.push(item);
      if (row.status === TaskStatus.IN_PROGRESS) inProgressCount += 1;
      if (row.status === TaskStatus.REVIEW) reviewCount += 1;
    }

    if (row.status !== TaskStatus.DONE) {
      if (isOverdue) overdueCount += 1;
      if (blockedByCount > 0) blockedCount += 1;
      if (isOverdue || blockedByCount > 0) {
        blockersAndOverdue.push(item);
      }
    }

    const isRelevantForNextWeek =
      row.status === TaskStatus.IN_PROGRESS ||
      row.status === TaskStatus.REVIEW ||
      (row.status === TaskStatus.TODO &&
        ((activeSprint && row.sprintId === activeSprint.id) || row.deadline <= nextWeekEndUtc));

    if (isRelevantForNextWeek) {
      nextWeekCandidates.push({
        ...item,
        priorityWeight: PRIORITY_WEIGHT[row.priority],
      });
    }
  }

  completedInWindow.sort((a, b) => {
    const ta = a.completedAtIso ? new Date(a.completedAtIso).getTime() : 0;
    const tb = b.completedAtIso ? new Date(b.completedAtIso).getTime() : 0;
    return tb - ta;
  });

  nextWeekCandidates.sort((a, b) => {
    if (a.deadlineYmd !== b.deadlineYmd) {
      return a.deadlineYmd.localeCompare(b.deadlineYmd);
    }
    return a.priorityWeight - b.priorityWeight;
  });

  const nextWeekSuggestions: WeeklyReportTaskItem[] = nextWeekCandidates
    .slice(0, 15)
    .map(({ priorityWeight: _pw, ...rest }) => rest);

  const payload: WeeklyReportPayloadDTO = {
    projectName: project.name,
    repositoryUrl: project.repositoryUrl,
    parsedRepo: githubResult.parsedRepo,
    fromYmd: query.from,
    toYmd: query.to,
    baseBranch: query.baseBranch,
    excludePromotionMerges: query.excludePromotionMerges,
    generatedAtIso: now.toISOString(),
    activeSprint: activeSprintSummary,
    github: {
      status: githubResult.status,
      notice: githubResult.notice,
      totalMergedCount: githubResult.totalMergedCount,
      excludedPromotionCount: githubResult.excludedPromotionCount,
      groups: githubResult.groups,
    },
    tasks: {
      completedInWindow,
      inProgressOrReview,
      blockersAndOverdue,
      nextWeekSuggestions,
      stats: {
        completedCount: completedInWindow.length,
        completedPlannedEstimateHours: Number(completedPlannedEstimateHours.toFixed(1)),
        completedWithEstimateCount,
        inProgressCount,
        reviewCount,
        overdueCount,
        blockedCount,
      },
    },
  };

  const defaultTitle = buildDefaultWeeklyReportTitle(query.from, query.to);
  const markdownReport = formatWeeklyReportMarkdown(payload);
  const zaloReport = formatWeeklyReportZalo(payload);

  return {
    defaultTitle,
    fromDate: query.from,
    toDate: query.to,
    baseBranch: query.baseBranch,
    markdownReport,
    zaloReport,
    payload,
  };
}

/**
 * Lists saved weekly reports for a Project from PostgreSQL (0 GitHub API calls).
 * - Workspace ADMIN sees both `DRAFT` and `PUBLISHED` reports.
 * - Non-Admin Project participants (`LEADER`, `MEMBER`, `INSTRUCTOR`) see `PUBLISHED` reports only.
 */
export async function listProjectWeeklyReportsService(
  actor: AuthContext,
  projectId: string
): Promise<SavedWeeklyReportDTO[]> {
  assertPermission(actor, PERMISSIONS.REPORT_READ);
  const validProjectId = parseProjectId(projectId);
  await assertProjectReadAccess(actor, validProjectId);

  const isAdmin = isWorkspaceAdmin(actor);
  const rows = await prisma.projectWeeklyReport.findMany({
    where: {
      projectId: validProjectId,
      ...(isAdmin ? {} : { status: WeeklyReportStatus.PUBLISHED }),
    },
    orderBy: [{ fromDate: "desc" }, { createdAt: "desc" }],
    take: 52,
    select: weeklyReportSelect,
  });

  return rows.map(mapSavedWeeklyReport);
}

export async function saveProjectWeeklyReportService(
  actor: AuthContext,
  projectId: string,
  rawInput: SaveWeeklyReportInput
): Promise<SavedWeeklyReportDTO> {
  assertAdminWeeklyReportAccess(actor);
  const validProjectId = parseProjectId(projectId);

  const parsed = saveWeeklyReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Dữ liệu lưu Báo cáo tuần không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }))
    );
  }

  const input = parsed.data;
  const now = new Date();

  const created = await prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: validProjectId },
      select: { id: true, name: true, status: true },
    });

    if (!project) {
      throw notFoundError("Không tìm thấy Project yêu cầu.");
    }

    if (project.status === ProjectStatus.ARCHIVED) {
      throw conflictError(
        "PROJECT_ARCHIVED",
        "Project đã lưu trữ (ARCHIVED) ở chế độ chỉ đọc nên không thể tạo hoặc công khai Báo cáo tuần mới."
      );
    }

    const row = await tx.projectWeeklyReport.create({
      data: {
        projectId: validProjectId,
        createdById: actor.userId,
        updatedById: actor.userId,
        title: input.title,
        fromDate: new Date(`${input.fromDate}T00:00:00.000Z`),
        toDate: new Date(`${input.toDate}T00:00:00.000Z`),
        baseBranch: input.baseBranch,
        status: input.status as WeeklyReportStatus,
        markdownContent: input.markdownContent,
        zaloContent: input.zaloContent,
        reportPayload: input.reportPayload as Prisma.InputJsonValue,
        publishedAt: input.status === "PUBLISHED" ? now : null,
      },
      select: weeklyReportSelect,
    });

    await tx.activityLog.create({
      data: {
        userId: actor.userId,
        projectId: validProjectId,
        action:
          input.status === "PUBLISHED" ? "WEEKLY_REPORT_PUBLISHED" : "WEEKLY_REPORT_DRAFT_SAVED",
        entityType: "ProjectWeeklyReport",
        entityId: row.id,
        description:
          input.status === "PUBLISHED"
            ? `Công khai Báo cáo tuần "${row.title}" lên trang Báo cáo Project`
            : `Lưu bản nháp Báo cáo tuần "${row.title}"`,
        metadata: {
          fromDate: input.fromDate,
          toDate: input.toDate,
          baseBranch: input.baseBranch,
          status: input.status,
        },
      },
    });

    return row;
  });

  return mapSavedWeeklyReport(created);
}

export async function updateProjectWeeklyReportService(
  actor: AuthContext,
  projectId: string,
  reportId: string,
  rawInput: UpdateWeeklyReportInput
): Promise<SavedWeeklyReportDTO> {
  assertAdminWeeklyReportAccess(actor);
  const validProjectId = parseProjectId(projectId);
  const validReportId = parseWeeklyReportId(reportId);

  const parsed = updateWeeklyReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật Báo cáo tuần không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }))
    );
  }

  const input = parsed.data;
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const [project, existing] = await Promise.all([
      tx.project.findUnique({
        where: { id: validProjectId },
        select: { id: true, status: true },
      }),
      tx.projectWeeklyReport.findFirst({
        where: { id: validReportId, projectId: validProjectId },
        select: { id: true, title: true, status: true, publishedAt: true },
      }),
    ]);

    if (!project) {
      throw notFoundError("Không tìm thấy Project yêu cầu.");
    }
    if (project.status === ProjectStatus.ARCHIVED) {
      throw conflictError(
        "PROJECT_ARCHIVED",
        "Project đã lưu trữ (ARCHIVED) ở chế độ chỉ đọc nên không thể chỉnh sửa Báo cáo tuần."
      );
    }
    if (!existing) {
      throw notFoundError("Không tìm thấy Báo cáo tuần yêu cầu.");
    }

    const nextStatus = (input.status as WeeklyReportStatus | undefined) ?? existing.status;
    const nextPublishedAt =
      nextStatus === WeeklyReportStatus.PUBLISHED ? (existing.publishedAt ?? now) : null;

    const row = await tx.projectWeeklyReport.update({
      where: { id: existing.id },
      data: {
        updatedById: actor.userId,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.markdownContent !== undefined ? { markdownContent: input.markdownContent } : {}),
        ...(input.zaloContent !== undefined ? { zaloContent: input.zaloContent } : {}),
        ...(input.reportPayload !== undefined
          ? { reportPayload: input.reportPayload as Prisma.InputJsonValue }
          : {}),
        status: nextStatus,
        publishedAt: nextPublishedAt,
      },
      select: weeklyReportSelect,
    });

    if (input.status && input.status !== existing.status) {
      await tx.activityLog.create({
        data: {
          userId: actor.userId,
          projectId: validProjectId,
          action:
            nextStatus === WeeklyReportStatus.PUBLISHED
              ? "WEEKLY_REPORT_PUBLISHED"
              : "WEEKLY_REPORT_UNPUBLISHED",
          entityType: "ProjectWeeklyReport",
          entityId: row.id,
          description:
            nextStatus === WeeklyReportStatus.PUBLISHED
              ? `Công khai Báo cáo tuần "${row.title}"`
              : `Gỡ công khai Báo cáo tuần "${row.title}" về trạng thái Nháp`,
        },
      });
    }

    return row;
  });

  return mapSavedWeeklyReport(updated);
}

export async function deleteProjectWeeklyReportService(
  actor: AuthContext,
  projectId: string,
  reportId: string
): Promise<{ deletedId: string }> {
  assertAdminWeeklyReportAccess(actor);
  const validProjectId = parseProjectId(projectId);
  const validReportId = parseWeeklyReportId(reportId);

  await prisma.$transaction(async (tx) => {
    const [project, existing] = await Promise.all([
      tx.project.findUnique({
        where: { id: validProjectId },
        select: { id: true, status: true },
      }),
      tx.projectWeeklyReport.findFirst({
        where: { id: validReportId, projectId: validProjectId },
        select: { id: true, title: true },
      }),
    ]);

    if (!project) {
      throw notFoundError("Không tìm thấy Project yêu cầu.");
    }
    if (project.status === ProjectStatus.ARCHIVED) {
      throw conflictError(
        "PROJECT_ARCHIVED",
        "Project đã lưu trữ (ARCHIVED) ở chế độ chỉ đọc nên không thể xóa Báo cáo tuần."
      );
    }
    if (!existing) {
      throw notFoundError("Không tìm thấy Báo cáo tuần yêu cầu.");
    }

    await tx.projectWeeklyReport.delete({
      where: { id: existing.id },
    });

    await tx.activityLog.create({
      data: {
        userId: actor.userId,
        projectId: validProjectId,
        action: "WEEKLY_REPORT_DELETED",
        entityType: "ProjectWeeklyReport",
        entityId: existing.id,
        description: `Xóa Báo cáo tuần "${existing.title}"`,
      },
    });
  });

  return { deletedId: validReportId };
}

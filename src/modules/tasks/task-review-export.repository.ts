import "server-only";
import { ProjectStatus, TaskStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  ExportableTaskStatus,
  TaskExportFormat,
  TaskReviewExportProjectOption,
} from "@/modules/tasks/task-review-export.schema";

const EXPORT_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  status: true,
} as const;

const TASK_EXPORT_INCLUDE = {
  createdBy: { select: EXPORT_USER_SELECT },
  project: {
    select: {
      id: true,
      name: true,
      status: true,
      description: true,
      objectives: true,
      scope: true,
      repositoryUrl: true,
      technologies: true,
      startDate: true,
      endDate: true,
      archivedAt: true,
      leader: { select: EXPORT_USER_SELECT },
      instructor: { select: EXPORT_USER_SELECT },
    },
  },
  sprint: {
    select: {
      id: true,
      name: true,
      goal: true,
      status: true,
      startDate: true,
      endDate: true,
      activatedAt: true,
      completedAt: true,
      cancelledAt: true,
    },
  },
  assignees: {
    orderBy: [{ assignedAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      assignedAt: true,
      removedAt: true,
      user: { select: EXPORT_USER_SELECT },
      assignedBy: { select: EXPORT_USER_SELECT },
    },
  },
  dependencies: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      dependsOnTaskId: true,
      createdAt: true,
      createdBy: { select: EXPORT_USER_SELECT },
      dependsOnTask: {
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          deadline: true,
        },
      },
    },
  },
  dependents: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      taskId: true,
      createdAt: true,
      createdBy: { select: EXPORT_USER_SELECT },
      task: {
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          deadline: true,
        },
      },
    },
  },
  reviews: {
    orderBy: [{ reviewedAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      decision: true,
      reason: true,
      reviewedAt: true,
      submittedBy: { select: EXPORT_USER_SELECT },
      reviewer: { select: EXPORT_USER_SELECT },
    },
  },
  history: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      action: true,
      fromStatus: true,
      toStatus: true,
      reason: true,
      oldValue: true,
      newValue: true,
      metadata: true,
      createdAt: true,
      actor: { select: EXPORT_USER_SELECT },
    },
  },
  comments: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      content: true,
      mentionedUserIds: true,
      createdAt: true,
      updatedAt: true,
      author: { select: EXPORT_USER_SELECT },
    },
  },
  subtasks: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      isCompleted: true,
      sortOrder: true,
      createdAt: true,
      updatedAt: true,
      createdBy: { select: EXPORT_USER_SELECT },
    },
  },
} satisfies Prisma.TaskInclude;

export type RawTaskForReviewExport = Prisma.TaskGetPayload<{
  include: typeof TASK_EXPORT_INCLUDE;
}>;

export interface RawDocumentForReviewExport {
  id: string;
  projectId: string;
  sprintId: string | null;
  title: string;
  url: string;
  category: Prisma.DocumentGetPayload<{ select: { category: true } }>["category"];
  description: string | null;
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
  uploadedBy: {
    id: string;
    fullName: string;
    email: string;
    status: Prisma.UserGetPayload<{ select: { status: true } }>["status"];
  };
}

function buildTaskScopeWhere(filters: {
  projectId?: string;
  includeArchived: boolean;
}): Prisma.TaskWhereInput {
  const where: Prisma.TaskWhereInput = {};

  if (filters.projectId) {
    where.projectId = filters.projectId;
  }

  if (!filters.includeArchived) {
    where.project = {
      status: {
        not: ProjectStatus.ARCHIVED,
      },
    };
  }

  return where;
}

export async function listProjectsForTaskExport(): Promise<TaskReviewExportProjectOption[]> {
  return prisma.project.findMany({
    select: {
      id: true,
      name: true,
      status: true,
    },
    orderBy: [{ createdAt: "desc" }, { name: "asc" }],
  });
}

export async function countExportableTasks(filters: {
  projectId?: string;
  includeArchived: boolean;
}): Promise<{ todoCount: number; inProgressCount: number; reviewCount: number }> {
  const baseWhere = buildTaskScopeWhere(filters);

  const [todoCount, inProgressCount, reviewCount] = await Promise.all([
    prisma.task.count({
      where: {
        ...baseWhere,
        status: TaskStatus.TODO,
      },
    }),
    prisma.task.count({
      where: {
        ...baseWhere,
        status: TaskStatus.IN_PROGRESS,
      },
    }),
    prisma.task.count({
      where: {
        ...baseWhere,
        status: TaskStatus.REVIEW,
      },
    }),
  ]);

  return { todoCount, inProgressCount, reviewCount };
}

/**
 * Unpaginated query returning EVERY task matching the target status and optional project filters
 * with all relational data needed for AI Agent review.
 */
export async function findTasksForReviewExport(filters: {
  status: ExportableTaskStatus;
  projectId?: string;
  includeArchived: boolean;
}): Promise<RawTaskForReviewExport[]> {
  const baseWhere = buildTaskScopeWhere(filters);

  return prisma.task.findMany({
    where: {
      ...baseWhere,
      status: filters.status,
    },
    include: TASK_EXPORT_INCLUDE,
    orderBy: [
      { project: { name: "asc" } },
      { deadline: "asc" },
      { createdAt: "asc" },
      { id: "asc" },
    ],
  });
}

export async function findRelatedDocumentsForProjects(
  projectIds: string[]
): Promise<RawDocumentForReviewExport[]> {
  if (projectIds.length === 0) {
    return [];
  }

  return prisma.document.findMany({
    where: {
      projectId: { in: projectIds },
      deletedAt: null,
    },
    select: {
      id: true,
      projectId: true,
      sprintId: true,
      title: true,
      url: true,
      category: true,
      description: true,
      isPinned: true,
      createdAt: true,
      updatedAt: true,
      uploadedBy: { select: EXPORT_USER_SELECT },
    },
    orderBy: [{ projectId: "asc" }, { isPinned: "desc" }, { createdAt: "desc" }, { id: "asc" }],
  });
}

export async function recordTaskReviewExportAuditLog(input: {
  actorId: string;
  status: ExportableTaskStatus;
  format: TaskExportFormat;
  projectId: string | null;
  includeArchived: boolean;
  taskCount: number;
  fileName: string;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "TASK_REVIEW_EXPORTED",
      entityType: "TASK_REVIEW_EXPORT",
      entityId: input.projectId,
      newValue: {
        status: input.status,
        format: input.format,
        projectId: input.projectId,
        includeArchived: input.includeArchived,
        taskCount: input.taskCount,
        fileName: input.fileName,
      },
    },
  });
}

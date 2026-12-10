import "server-only";
import { TaskHistoryAction } from "@prisma/client";
import { badRequestError } from "@/lib/errors";
import { sanitizeExternalHttpUrl } from "@/lib/safe-url";
import { assertAdmin } from "@/modules/authorization/policy.service";
import { formatTaskCode } from "@/modules/tasks/task.schema";
import {
  countExportableTasks,
  findRelatedDocumentsForProjects,
  findTasksForReviewExport,
  listProjectsForTaskExport,
  recordTaskReviewExportAuditLog,
  type RawDocumentForReviewExport,
  type RawTaskForReviewExport,
} from "@/modules/tasks/task-review-export.repository";
import {
  taskReviewExportQuerySchema,
  taskReviewExportSummaryQuerySchema,
  type ExportDocumentRecord,
  type ExportReviewRecord,
  type ExportReviewSubmissionRecord,
  type ExportedTaskItem,
  type TaskReviewExportPayload,
  type TaskReviewExportResult,
  type TaskReviewExportSummary,
} from "@/modules/tasks/task-review-export.schema";
import {
  buildTaskReviewExportFileName,
  getTaskReviewExportMimeType,
  serializeTaskReviewExportToJson,
  serializeTaskReviewExportToMarkdown,
} from "@/modules/tasks/task-review-export.serializer";
import type { AuthContext } from "@/types/auth";

function parseReferenceLinks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const results: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const sanitized = sanitizeExternalHttpUrl(item);
    if (sanitized) {
      results.push(sanitized);
    } else if (item.trim().length > 0) {
      results.push(item.trim());
    }
  }
  return results;
}

function parseMentionedUserIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function mapDocumentRecord(doc: RawDocumentForReviewExport): ExportDocumentRecord {
  return {
    id: doc.id,
    projectId: doc.projectId,
    sprintId: doc.sprintId,
    title: doc.title,
    url: doc.url,
    category: doc.category,
    description: doc.description,
    isPinned: doc.isPinned,
    uploadedBy: doc.uploadedBy,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function mapTaskToExportItem(
  task: RawTaskForReviewExport,
  docsByProject: Map<string, ExportDocumentRecord[]>
): ExportedTaskItem {
  const currentAssignees = task.assignees
    .filter((assignee) => assignee.removedAt === null)
    .map((assignee) => ({
      id: assignee.id,
      user: assignee.user,
      assignedBy: assignee.assignedBy,
      assignedAt: assignee.assignedAt.toISOString(),
      removedAt: null,
    }));

  const removedAssignees = task.assignees
    .filter((assignee) => assignee.removedAt !== null)
    .map((assignee) => ({
      id: assignee.id,
      user: assignee.user,
      assignedBy: assignee.assignedBy,
      assignedAt: assignee.assignedAt.toISOString(),
      removedAt: assignee.removedAt ? assignee.removedAt.toISOString() : null,
    }));

  const projectDocs = docsByProject.get(task.projectId) ?? [];
  const projectDocumentIds = projectDocs
    .filter((doc) => doc.sprintId === null)
    .map((doc) => doc.id);
  const sprintDocumentIds = task.sprintId
    ? projectDocs.filter((doc) => doc.sprintId === task.sprintId).map((doc) => doc.id)
    : [];

  const submissions: ExportReviewSubmissionRecord[] = task.history
    .filter((entry) => entry.action === TaskHistoryAction.REVIEW_SUBMITTED)
    .map((entry) => ({
      historyId: entry.id,
      submittedBy: entry.actor,
      submittedAt: entry.createdAt.toISOString(),
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      reason: entry.reason,
      metadata: entry.metadata,
    }));

  const reviewRecords: ExportReviewRecord[] = task.reviews.map((review) => ({
    id: review.id,
    submittedBy: review.submittedBy,
    reviewer: review.reviewer,
    decision: review.decision,
    reason: review.reason,
    reviewedAt: review.reviewedAt.toISOString(),
  }));

  const latestSubmission = submissions.length > 0 ? submissions[submissions.length - 1] : null;
  const latestDecision = reviewRecords.length > 0 ? reviewRecords[reviewRecords.length - 1] : null;

  return {
    taskInformation: {
      id: task.id,
      code: formatTaskCode(task.id),
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      createdBy: task.createdBy,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
      completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    },
    context: {
      project: {
        id: task.project.id,
        name: task.project.name,
        status: task.project.status,
        description: task.project.description,
        objectives: task.project.objectives,
        scope: task.project.scope,
        repositoryUrl: task.project.repositoryUrl,
        technologies: task.project.technologies,
        startDate: task.project.startDate.toISOString(),
        endDate: task.project.endDate.toISOString(),
        archivedAt: task.project.archivedAt ? task.project.archivedAt.toISOString() : null,
        leader: task.project.leader,
        instructor: task.project.instructor,
      },
      sprint: task.sprint
        ? {
            id: task.sprint.id,
            name: task.sprint.name,
            goal: task.sprint.goal,
            status: task.sprint.status,
            startDate: task.sprint.startDate.toISOString(),
            endDate: task.sprint.endDate.toISOString(),
            activatedAt: task.sprint.activatedAt ? task.sprint.activatedAt.toISOString() : null,
            completedAt: task.sprint.completedAt ? task.sprint.completedAt.toISOString() : null,
            cancelledAt: task.sprint.cancelledAt ? task.sprint.cancelledAt.toISOString() : null,
          }
        : null,
    },
    assignment: {
      currentAssignees,
      removedAssignees,
    },
    schedule: {
      startDate: task.startDate ? task.startDate.toISOString() : null,
      deadline: task.deadline.toISOString(),
      estimateHours: task.estimateHours,
    },
    progress: {
      progressNotes: task.progressNotes,
      subtasks: task.subtasks.map((subtask) => ({
        id: subtask.id,
        title: subtask.title,
        isCompleted: subtask.isCompleted,
        sortOrder: subtask.sortOrder,
        createdBy: subtask.createdBy,
        createdAt: subtask.createdAt.toISOString(),
        updatedAt: subtask.updatedAt.toISOString(),
      })),
    },
    dependencies: {
      dependsOn: task.dependencies.map((dep) => ({
        id: dep.id,
        relatedTaskId: dep.dependsOnTask.id,
        relatedTaskCode: formatTaskCode(dep.dependsOnTask.id),
        relatedTaskTitle: dep.dependsOnTask.title,
        relatedTaskStatus: dep.dependsOnTask.status,
        relatedTaskPriority: dep.dependsOnTask.priority,
        relatedTaskDeadline: dep.dependsOnTask.deadline.toISOString(),
        createdBy: dep.createdBy,
        createdAt: dep.createdAt.toISOString(),
      })),
      dependedBy: task.dependents.map((dep) => ({
        id: dep.id,
        relatedTaskId: dep.task.id,
        relatedTaskCode: formatTaskCode(dep.task.id),
        relatedTaskTitle: dep.task.title,
        relatedTaskStatus: dep.task.status,
        relatedTaskPriority: dep.task.priority,
        relatedTaskDeadline: dep.task.deadline.toISOString(),
        createdBy: dep.createdBy,
        createdAt: dep.createdAt.toISOString(),
      })),
    },
    references: {
      referenceLinks: parseReferenceLinks(task.referenceLinks),
      projectDocumentIds,
      sprintDocumentIds,
    },
    review: {
      latestSubmission,
      submissions,
      reviewEntries: reviewRecords,
    },
    result: {
      latestDecision,
      decisions: reviewRecords,
    },
    comments: task.comments.map((comment) => ({
      id: comment.id,
      author: comment.author,
      content: comment.content,
      mentionedUserIds: parseMentionedUserIds(comment.mentionedUserIds),
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    })),
    history: task.history.map((entry) => ({
      id: entry.id,
      actor: entry.actor,
      action: entry.action,
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      reason: entry.reason,
      oldValue: entry.oldValue,
      newValue: entry.newValue,
      metadata: entry.metadata,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}

export async function getTaskReviewExportSummaryService(
  actor: AuthContext,
  rawQuery?: Record<string, unknown>
): Promise<TaskReviewExportSummary> {
  assertAdmin(actor);

  const parsed = taskReviewExportSummaryQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw badRequestError(
      "Tham số lọc không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || undefined,
        message: issue.message,
      }))
    );
  }

  const { projectId, includeArchived } = parsed.data;

  const [counts, projects] = await Promise.all([
    countExportableTasks({ projectId, includeArchived }),
    listProjectsForTaskExport(),
  ]);

  return {
    todoCount: counts.todoCount,
    inProgressCount: counts.inProgressCount,
    reviewCount: counts.reviewCount,
    filters: {
      projectId: projectId ?? null,
      includeArchived,
    },
    projects,
  };
}

export async function exportTasksForReviewService(
  actor: AuthContext,
  rawQuery: Record<string, unknown>
): Promise<TaskReviewExportResult> {
  assertAdmin(actor);

  const parsed = taskReviewExportQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw badRequestError(
      "Tham số export không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || undefined,
        message: issue.message,
      }))
    );
  }

  const { status, format, projectId, includeArchived } = parsed.data;
  const exportedAt = new Date();

  const rawTasks = await findTasksForReviewExport({
    status,
    projectId,
    includeArchived,
  });

  const projectIds = Array.from(new Set(rawTasks.map((task) => task.projectId)));
  const rawDocuments = await findRelatedDocumentsForProjects(projectIds);
  const relatedDocuments = rawDocuments.map(mapDocumentRecord);

  const docsByProject = new Map<string, ExportDocumentRecord[]>();
  for (const doc of relatedDocuments) {
    const list = docsByProject.get(doc.projectId);
    if (list) {
      list.push(doc);
    } else {
      docsByProject.set(doc.projectId, [doc]);
    }
  }

  const exportedTasks = rawTasks.map((task) => mapTaskToExportItem(task, docsByProject));

  const payload: TaskReviewExportPayload = {
    exportMetadata: {
      schemaVersion: "1.0",
      exportedAt: exportedAt.toISOString(),
      exportedBy: {
        id: actor.userId,
        fullName: actor.fullName,
        email: actor.email,
      },
      targetStatus: status,
      format,
      filters: {
        projectId: projectId ?? null,
        includeArchived,
      },
      totalTasks: exportedTasks.length,
      totalProjects: projectIds.length,
      totalRelatedDocuments: relatedDocuments.length,
    },
    relatedDocuments,
    tasks: exportedTasks,
  };

  const fileName = buildTaskReviewExportFileName(status, format, exportedAt);
  const mimeType = getTaskReviewExportMimeType(format);
  const content =
    format === "markdown"
      ? serializeTaskReviewExportToMarkdown(payload)
      : serializeTaskReviewExportToJson(payload);

  await recordTaskReviewExportAuditLog({
    actorId: actor.userId,
    status,
    format,
    projectId: projectId ?? null,
    includeArchived,
    taskCount: exportedTasks.length,
    fileName,
  });

  return {
    fileName,
    format,
    mimeType,
    status,
    taskCount: exportedTasks.length,
    exportedAt: exportedAt.toISOString(),
    content,
    payload,
  };
}

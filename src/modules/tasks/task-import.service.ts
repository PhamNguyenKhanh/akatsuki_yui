import "server-only";
import { SprintStatus, TaskHistoryAction, TaskStatus, type Prisma } from "@prisma/client";
import { acquireProjectShareLock } from "@/lib/db-locks";
import { badRequestError, conflictError, notFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import { assertProjectLeaderAccess, parseProjectId } from "@/modules/authorization/project-access";
import { assertProjectNotArchivedForTaskMutation } from "@/modules/tasks/task.access";
import {
  taskHistoryRepository,
  type AppendTaskHistoryInput,
} from "@/modules/tasks/task-history.repository";
import { bulkImportTasksSchema } from "@/modules/tasks/task-import.parser";
import type { AuthContext } from "@/types/auth";

export interface BulkImportTasksResult {
  createdCount: number;
  taskIds: string[];
}

export async function bulkImportTasksService(
  actor: AuthContext,
  projectId: string,
  rawInput: unknown
): Promise<BulkImportTasksResult> {
  assertPermission(actor, PERMISSIONS.TASK_CREATE);
  const validProjectId = parseProjectId(projectId);

  const parsed = bulkImportTasksSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Dữ liệu import Task không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }))
    );
  }

  const { tasks, sprintId } = parsed.data;
  if (sprintId) {
    assertPermission(actor, PERMISSIONS.SPRINT_MANAGE);
  }

  return prisma.$transaction(async (tx) => {
    await acquireProjectShareLock(tx, validProjectId);
    const project = await assertProjectLeaderAccess(actor, validProjectId, tx);
    assertProjectNotArchivedForTaskMutation(project.status);

    let targetSprint: {
      id: string;
      name: string;
      status: SprintStatus;
    } | null = null;

    if (sprintId) {
      const sprint = await tx.sprint.findUnique({
        where: { id: sprintId },
        select: {
          id: true,
          projectId: true,
          name: true,
          status: true,
          isHidden: true,
        },
      });

      if (!sprint || sprint.projectId !== project.id || sprint.isHidden) {
        throw notFoundError("Không tìm thấy Sprint đích trong Project này.");
      }

      if (sprint.status !== SprintStatus.PLANNED && sprint.status !== SprintStatus.ACTIVE) {
        throw conflictError(
          "CONFLICT",
          "Chỉ có thể import Task vào Sprint đang ở trạng thái PLANNED hoặc ACTIVE."
        );
      }

      targetSprint = {
        id: sprint.id,
        name: sprint.name,
        status: sprint.status,
      };
    }

    const createdTaskIds: string[] = [];
    const subtaskRows: Prisma.TaskSubtaskCreateManyInput[] = [];
    const historyInputs: AppendTaskHistoryInput[] = [];

    for (const item of tasks) {
      const createdTask = await tx.task.create({
        data: {
          projectId: project.id,
          sprintId: targetSprint?.id ?? null,
          createdById: actor.userId,
          title: item.title,
          description: item.description,
          priority: item.priority,
          status: TaskStatus.TODO,
          deadline: item.deadline,
          estimateHours: item.estimateHours,
          referenceLinks: [],
        },
        select: { id: true },
      });

      createdTaskIds.push(createdTask.id);

      for (let index = 0; index < item.subtasks.length; index += 1) {
        subtaskRows.push({
          taskId: createdTask.id,
          createdById: actor.userId,
          title: item.subtasks[index],
          isCompleted: false,
          sortOrder: index,
        });
      }

      historyInputs.push({
        taskId: createdTask.id,
        actorId: actor.userId,
        action: TaskHistoryAction.CREATED,
        toStatus: TaskStatus.TODO,
        newValue: {
          title: item.title,
          priority: item.priority,
          startDate: null,
          deadline: item.deadline.toISOString(),
          estimateHours: item.estimateHours,
          referenceLinks: [],
          assigneeIds: [],
        },
        metadata: {
          source: "bulk_import",
          projectStatusAtCreation: project.status,
        },
      });

      if (targetSprint) {
        historyInputs.push({
          taskId: createdTask.id,
          actorId: actor.userId,
          action: TaskHistoryAction.SPRINT_ASSIGNED,
          oldValue: { sprintId: null },
          newValue: {
            sprintId: targetSprint.id,
            sprintName: targetSprint.name,
          },
          metadata: {
            source: "bulk_import",
            sprintStatus: targetSprint.status,
          },
        });
      }
    }

    if (subtaskRows.length > 0) {
      await tx.taskSubtask.createMany({
        data: subtaskRows,
      });
    }

    await taskHistoryRepository.appendManyTaskHistories(historyInputs, tx);

    return {
      createdCount: createdTaskIds.length,
      taskIds: createdTaskIds,
    };
  });
}

import "server-only";
import { TaskHistoryAction, TaskStatus } from "@prisma/client";
import { acquireProjectShareLock, acquireTaskUpdateLock } from "@/lib/db-locks";
import { conflictError, forbiddenError, notFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isWorkspaceAdmin } from "@/modules/projects/project.access";
import { assertProjectNotArchivedForTaskMutation, parseTaskId } from "@/modules/tasks/task.access";
import { formatTaskCode } from "@/modules/tasks/task.schema";
import { taskHistoryRepository } from "@/modules/tasks/task-history.repository";
import { VISIBLE_TASK_WHERE } from "@/modules/tasks/visibility";
import type { AuthContext } from "@/types/auth";

export interface TaskVisibilityResult {
  taskId: string;
  projectId: string;
  isHidden: boolean;
}

const HIDEABLE_TASK_STATUSES = new Set<TaskStatus>([TaskStatus.TODO, TaskStatus.DONE]);

export async function hideTaskService(
  actor: AuthContext,
  taskId: string
): Promise<TaskVisibilityResult> {
  if (!isWorkspaceAdmin(actor)) {
    throw forbiddenError("Chỉ quản trị viên (ADMIN) mới có quyền ẩn Task.");
  }

  const validTaskId = parseTaskId(taskId);

  return prisma.$transaction(async (tx) => {
    const preTask = await tx.task.findUnique({
      where: { id: validTaskId },
      select: { id: true, projectId: true },
    });

    if (!preTask) {
      throw notFoundError("Không tìm thấy Task yêu cầu.");
    }

    await acquireProjectShareLock(tx, preTask.projectId);
    await acquireTaskUpdateLock(tx, validTaskId);

    const task = await tx.task.findUnique({
      where: { id: validTaskId },
      select: {
        id: true,
        projectId: true,
        title: true,
        status: true,
        isHidden: true,
        project: {
          select: { status: true },
        },
      },
    });

    if (!task) {
      throw notFoundError("Không tìm thấy Task yêu cầu.");
    }

    assertProjectNotArchivedForTaskMutation(task.project.status);

    if (task.isHidden) {
      throw conflictError("CONFLICT", "Task này đã ở trạng thái ẩn.");
    }

    if (!HIDEABLE_TASK_STATUSES.has(task.status)) {
      throw conflictError(
        "CONFLICT",
        "Chỉ có thể ẩn Task đang ở trạng thái TODO hoặc DONE."
      );
    }

    if (task.status === TaskStatus.TODO) {
      const blockingDependents = await tx.taskDependency.findMany({
        where: {
          dependsOnTaskId: task.id,
          task: VISIBLE_TASK_WHERE,
        },
        select: {
          task: {
            select: { id: true, title: true },
          },
        },
        take: 5,
      });

      if (blockingDependents.length > 0) {
        const preview = blockingDependents
          .map((item) => `${formatTaskCode(item.task.id)} (${item.task.title})`)
          .join(", ");
        throw conflictError(
          "CONFLICT",
          `Không thể ẩn Task đang TODO vì đang là tiền điều kiện của Task chưa ẩn: ${preview}. Hãy gỡ phụ thuộc trước.`
        );
      }
    }

    const now = new Date();
    await tx.task.update({
      where: { id: task.id },
      data: {
        isHidden: true,
        hiddenAt: now,
        hiddenById: actor.userId,
      },
      select: { id: true },
    });

    await taskHistoryRepository.appendTaskHistory(
      {
        taskId: task.id,
        actorId: actor.userId,
        action: TaskHistoryAction.HIDDEN,
        oldValue: { isHidden: false },
        newValue: { isHidden: true },
        metadata: {
          statusAtHide: task.status,
        },
      },
      tx
    );

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: "TASK_HIDDEN",
        entityType: "Task",
        entityId: task.id,
        oldValue: { isHidden: false, status: task.status },
        newValue: {
          isHidden: true,
          hiddenAt: now.toISOString(),
          projectId: task.projectId,
          title: task.title,
        },
      },
    });

    return {
      taskId: task.id,
      projectId: task.projectId,
      isHidden: true,
    };
  });
}

export async function unhideTaskService(
  actor: AuthContext,
  taskId: string
): Promise<TaskVisibilityResult> {
  if (!isWorkspaceAdmin(actor)) {
    throw forbiddenError("Chỉ quản trị viên (ADMIN) mới có quyền hiện lại Task.");
  }

  const validTaskId = parseTaskId(taskId);

  return prisma.$transaction(async (tx) => {
    const preTask = await tx.task.findUnique({
      where: { id: validTaskId },
      select: { id: true, projectId: true },
    });

    if (!preTask) {
      throw notFoundError("Không tìm thấy Task yêu cầu.");
    }

    await acquireProjectShareLock(tx, preTask.projectId);
    await acquireTaskUpdateLock(tx, validTaskId);

    const task = await tx.task.findUnique({
      where: { id: validTaskId },
      select: {
        id: true,
        projectId: true,
        title: true,
        status: true,
        isHidden: true,
        hiddenAt: true,
        project: {
          select: { status: true },
        },
      },
    });

    if (!task) {
      throw notFoundError("Không tìm thấy Task yêu cầu.");
    }

    assertProjectNotArchivedForTaskMutation(task.project.status);

    if (!task.isHidden) {
      throw conflictError("CONFLICT", "Task này hiện không bị ẩn.");
    }

    await tx.task.update({
      where: { id: task.id },
      data: {
        isHidden: false,
        hiddenAt: null,
        hiddenById: null,
      },
      select: { id: true },
    });

    await taskHistoryRepository.appendTaskHistory(
      {
        taskId: task.id,
        actorId: actor.userId,
        action: TaskHistoryAction.UNHIDDEN,
        oldValue: { isHidden: true },
        newValue: { isHidden: false },
        metadata: {
          statusAtUnhide: task.status,
        },
      },
      tx
    );

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: "TASK_UNHIDDEN",
        entityType: "Task",
        entityId: task.id,
        oldValue: {
          isHidden: true,
          hiddenAt: task.hiddenAt?.toISOString() ?? null,
        },
        newValue: {
          isHidden: false,
          projectId: task.projectId,
          title: task.title,
        },
      },
    });

    return {
      taskId: task.id,
      projectId: task.projectId,
      isHidden: false,
    };
  });
}

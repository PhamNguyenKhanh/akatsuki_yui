import "server-only";
import { TaskHistoryAction } from "@prisma/client";
import {
  acquireAdvisoryXactLock,
  acquireProjectShareLock,
  acquireTaskUpdateLock,
} from "@/lib/db-locks";
import { badRequestError, conflictError, notFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isPrismaUniqueViolation } from "@/lib/prisma-errors";
import { uuidSchema } from "@/lib/validations/common";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import {
  taskHistoryRepository,
  type AppendTaskHistoryInput,
} from "@/modules/tasks/task-history.repository";
import { taskRepository, type TaskDependencyItemDTO } from "@/modules/tasks/task.repository";
import {
  assertProjectNotArchivedForTaskMutation,
  assertTaskLeaderAccess,
  assertTaskNotDoneForMutation,
  assertTaskReadAccess,
  parseTaskId,
} from "@/modules/tasks/task.access";
import {
  addTaskDependencySchema,
  formatTaskCode,
  syncTaskDependenciesSchema,
} from "@/modules/tasks/task.schema";
import type { AuthContext } from "@/types/auth";

/**
 * Checks whether there is a directed dependency path from `startTaskId` to `targetTaskId`
 * across edges of shape `{ taskId, dependsOnTaskId }`.
 * When adding `taskId -> dependsOnTaskId`, a cycle exists iff `dependsOnTaskId` can reach `taskId`.
 */
export function hasDependencyPath(
  edges: { taskId: string; dependsOnTaskId: string }[],
  startTaskId: string,
  targetTaskId: string
): boolean {
  if (startTaskId === targetTaskId) return true;

  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const neighbors = adjacency.get(edge.taskId);
    if (neighbors) {
      neighbors.push(edge.dependsOnTaskId);
    } else {
      adjacency.set(edge.taskId, [edge.dependsOnTaskId]);
    }
  }

  const visited = new Set<string>([startTaskId]);
  const queue: string[] = [startTaskId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adjacency.get(current);
    if (!neighbors) continue;

    for (const next of neighbors) {
      if (next === targetTaskId) {
        return true;
      }
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  return false;
}

export async function listTaskDependenciesService(
  actor: AuthContext,
  taskId: string
): Promise<TaskDependencyItemDTO[]> {
  assertPermission(actor, PERMISSIONS.TASK_READ);
  const validTaskId = parseTaskId(taskId);
  await assertTaskReadAccess(actor, validTaskId);
  return taskRepository.listTaskDependencies(validTaskId);
}

export async function addTaskDependencyService(
  actor: AuthContext,
  taskId: string,
  rawInput: unknown
): Promise<TaskDependencyItemDTO[]> {
  assertPermission(actor, PERMISSIONS.TASK_UPDATE);
  const validTaskId = parseTaskId(taskId);

  const parsed = addTaskDependencySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Dữ liệu thiết lập phụ thuộc Task không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "dependsOnTaskId",
        message: issue.message,
      }))
    );
  }

  const dependsOnTaskId = parsed.data.dependsOnTaskId;

  if (validTaskId === dependsOnTaskId) {
    throw conflictError(
      "TASK_DEPENDENCY_SELF_REFERENCE",
      "Một Task không thể phụ thuộc vào chính nó.",
      [
        {
          field: "dependsOnTaskId",
          taskId: validTaskId,
          message: "Self-reference dependency không được phép.",
        },
      ]
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const preTask = await tx.task.findUnique({
        where: { id: validTaskId },
        select: { projectId: true },
      });
      if (preTask) {
        await acquireProjectShareLock(tx, preTask.projectId);
        await acquireAdvisoryXactLock(tx, `task_dep:${preTask.projectId}`);
        await acquireTaskUpdateLock(tx, validTaskId);
      }
      const { task, project } = await assertTaskLeaderAccess(actor, validTaskId, tx);
      assertProjectNotArchivedForTaskMutation(project.status);

      // Acquire advisory lock only if preTask missed (e.g. non-existent or mock edge)
      if (!preTask || preTask.projectId !== project.id) {
        await acquireAdvisoryXactLock(tx, `task_dep:${project.id}`);
      }

      const [freshTask, dependsOnTask] = await Promise.all([
        tx.task.findUnique({
          where: { id: task.id },
          select: { id: true, status: true },
        }),
        tx.task.findUnique({
          where: { id: dependsOnTaskId },
          select: { id: true, projectId: true, title: true, status: true },
        }),
      ]);

      if (!freshTask) {
        throw notFoundError("Không tìm thấy Task yêu cầu.");
      }
      if (!dependsOnTask) {
        throw notFoundError("Không tìm thấy Task tiền điều kiện.");
      }

      if (dependsOnTask.projectId !== project.id) {
        throw badRequestError(
          "Chỉ được thiết lập phụ thuộc giữa các Task trong cùng một Project.",
          [
            {
              field: "dependsOnTaskId",
              taskId: dependsOnTask.id,
              taskTitle: dependsOnTask.title,
              taskStatus: dependsOnTask.status,
              message: "Task tiền điều kiện không thuộc cùng Project.",
            },
          ]
        );
      }

      assertTaskNotDoneForMutation(freshTask.status);

      const existing = await tx.taskDependency.findUnique({
        where: {
          taskId_dependsOnTaskId: {
            taskId: task.id,
            dependsOnTaskId,
          },
        },
        select: { id: true },
      });

      if (existing) {
        throw conflictError(
          "TASK_DEPENDENCY_EXISTS",
          "Liên kết phụ thuộc giữa hai Task này đã tồn tại.",
          [
            {
              field: "dependsOnTaskId",
              taskId: dependsOnTask.id,
              taskTitle: dependsOnTask.title,
              taskStatus: dependsOnTask.status,
              message: "Dependency đã tồn tại.",
            },
          ]
        );
      }

      const edges = await taskRepository.getProjectDependencyEdges(project.id, tx);
      if (hasDependencyPath(edges, dependsOnTaskId, task.id)) {
        throw conflictError(
          "TASK_DEPENDENCY_CYCLE",
          "Không thể thêm phụ thuộc vì sẽ tạo thành chu trình phụ thuộc (cycle) trong Project.",
          [
            {
              field: "dependsOnTaskId",
              taskId: dependsOnTask.id,
              taskTitle: dependsOnTask.title,
              taskStatus: dependsOnTask.status,
              message: `Phát hiện chu trình khi thêm phụ thuộc ${formatTaskCode(dependsOnTask.id)}.`,
            },
          ]
        );
      }

      await tx.taskDependency.create({
        data: {
          taskId: task.id,
          dependsOnTaskId,
          createdById: actor.userId,
        },
      });

      await taskHistoryRepository.appendTaskHistory(
        {
          taskId: task.id,
          actorId: actor.userId,
          action: TaskHistoryAction.DEPENDENCY_ADDED,
          newValue: {
            dependsOnTaskId: dependsOnTask.id,
            code: formatTaskCode(dependsOnTask.id),
            title: dependsOnTask.title,
            status: dependsOnTask.status,
          },
        },
        tx
      );

      await tx.task.update({
        where: { id: task.id },
        data: { updatedAt: new Date() },
        select: { id: true },
      });

      return taskRepository.listTaskDependencies(task.id, tx);
    });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw conflictError(
        "TASK_DEPENDENCY_EXISTS",
        "Liên kết phụ thuộc giữa hai Task này đã tồn tại."
      );
    }
    throw error;
  }
}

export async function syncTaskDependenciesService(
  actor: AuthContext,
  taskId: string,
  rawInput: unknown
): Promise<TaskDependencyItemDTO[]> {
  assertPermission(actor, PERMISSIONS.TASK_UPDATE);
  const validTaskId = parseTaskId(taskId);

  const parsed = syncTaskDependenciesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Danh sách phụ thuộc Task không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "dependsOnTaskIds",
        message: issue.message,
      }))
    );
  }

  const targetIds = parsed.data.dependsOnTaskIds;

  if (targetIds.includes(validTaskId)) {
    throw conflictError(
      "TASK_DEPENDENCY_SELF_REFERENCE",
      "Một Task không thể phụ thuộc vào chính nó.",
      [
        {
          field: "dependsOnTaskIds",
          taskId: validTaskId,
          message: "Self-reference dependency không được phép.",
        },
      ]
    );
  }

  return prisma.$transaction(async (tx) => {
    const preTask = await tx.task.findUnique({
      where: { id: validTaskId },
      select: { projectId: true },
    });
    if (preTask) {
      await acquireProjectShareLock(tx, preTask.projectId);
      await acquireAdvisoryXactLock(tx, `task_dep:${preTask.projectId}`);
      await acquireTaskUpdateLock(tx, validTaskId);
    }

    const { task, project } = await assertTaskLeaderAccess(actor, validTaskId, tx);
    assertProjectNotArchivedForTaskMutation(project.status);

    if (!preTask || preTask.projectId !== project.id) {
      await acquireAdvisoryXactLock(tx, `task_dep:${project.id}`);
    }

    const freshTask = await tx.task.findUnique({
      where: { id: task.id },
      select: { id: true, status: true },
    });
    if (!freshTask) {
      throw notFoundError("Không tìm thấy Task yêu cầu.");
    }
    assertTaskNotDoneForMutation(freshTask.status);

    const currentRows = await tx.taskDependency.findMany({
      where: { taskId: task.id },
      select: {
        dependsOnTaskId: true,
        dependsOnTask: {
          select: {
            id: true,
            title: true,
            status: true,
          },
        },
      },
    });

    const currentIdSet = new Set(currentRows.map((row) => row.dependsOnTaskId));
    const targetIdSet = new Set(targetIds);

    const toAddIds = targetIds.filter((id) => !currentIdSet.has(id));
    const toRemoveRows = currentRows.filter((row) => !targetIdSet.has(row.dependsOnTaskId));

    if (toAddIds.length === 0 && toRemoveRows.length === 0) {
      return taskRepository.listTaskDependencies(task.id, tx);
    }

    const toAddTasks =
      toAddIds.length > 0
        ? await tx.task.findMany({
            where: { id: { in: toAddIds } },
            select: { id: true, projectId: true, title: true, status: true },
          })
        : [];

    const toAddMap = new Map(toAddTasks.map((item) => [item.id, item]));
    for (const addId of toAddIds) {
      const candidate = toAddMap.get(addId);
      if (!candidate) {
        throw notFoundError("Không tìm thấy một hoặc nhiều Task tiền điều kiện.");
      }
      if (candidate.projectId !== project.id) {
        throw badRequestError(
          "Chỉ được thiết lập phụ thuộc giữa các Task trong cùng một Project.",
          [
            {
              field: "dependsOnTaskIds",
              taskId: candidate.id,
              taskTitle: candidate.title,
              taskStatus: candidate.status,
              message: "Task tiền điều kiện không thuộc cùng Project.",
            },
          ]
        );
      }
    }

    if (toAddIds.length > 0) {
      const removedIdSet = new Set(toRemoveRows.map((row) => row.dependsOnTaskId));
      const allEdges = await taskRepository.getProjectDependencyEdges(project.id, tx);
      const effectiveEdges = allEdges.filter(
        (edge) => !(edge.taskId === task.id && removedIdSet.has(edge.dependsOnTaskId))
      );

      for (const addId of toAddIds) {
        const candidate = toAddMap.get(addId)!;
        if (hasDependencyPath(effectiveEdges, addId, task.id)) {
          throw conflictError(
            "TASK_DEPENDENCY_CYCLE",
            `Không thể thêm phụ thuộc ${formatTaskCode(candidate.id)} · "${candidate.title}" vì sẽ tạo thành chu trình phụ thuộc trong Project.`,
            [
              {
                field: "dependsOnTaskIds",
                taskId: candidate.id,
                taskTitle: candidate.title,
                taskStatus: candidate.status,
                message: `Phát hiện chu trình khi thêm phụ thuộc ${formatTaskCode(candidate.id)}.`,
              },
            ]
          );
        }
        effectiveEdges.push({ taskId: task.id, dependsOnTaskId: addId });
      }
    }

    if (toRemoveRows.length > 0) {
      await tx.taskDependency.deleteMany({
        where: {
          taskId: task.id,
          dependsOnTaskId: {
            in: toRemoveRows.map((row) => row.dependsOnTaskId),
          },
        },
      });
    }

    if (toAddIds.length > 0) {
      await tx.taskDependency.createMany({
        data: toAddIds.map((dependsOnTaskId) => ({
          taskId: task.id,
          dependsOnTaskId,
          createdById: actor.userId,
        })),
      });
    }

    const historyInputs: AppendTaskHistoryInput[] = [
      ...toRemoveRows.map((row) => ({
        taskId: task.id,
        actorId: actor.userId,
        action: TaskHistoryAction.DEPENDENCY_REMOVED,
        oldValue: {
          dependsOnTaskId: row.dependsOnTask.id,
          code: formatTaskCode(row.dependsOnTask.id),
          title: row.dependsOnTask.title,
          status: row.dependsOnTask.status,
        },
      })),
      ...toAddIds.map((addId) => {
        const candidate = toAddMap.get(addId)!;
        return {
          taskId: task.id,
          actorId: actor.userId,
          action: TaskHistoryAction.DEPENDENCY_ADDED,
          newValue: {
            dependsOnTaskId: candidate.id,
            code: formatTaskCode(candidate.id),
            title: candidate.title,
            status: candidate.status,
          },
        };
      }),
    ];

    await taskHistoryRepository.appendManyTaskHistories(historyInputs, tx);

    await tx.task.update({
      where: { id: task.id },
      data: { updatedAt: new Date() },
      select: { id: true },
    });

    return taskRepository.listTaskDependencies(task.id, tx);
  });
}

export async function removeTaskDependencyService(
  actor: AuthContext,
  taskId: string,
  dependsOnTaskId: string
): Promise<TaskDependencyItemDTO[]> {
  assertPermission(actor, PERMISSIONS.TASK_UPDATE);
  const validTaskId = parseTaskId(taskId);

  const parsedDepId = uuidSchema.safeParse(dependsOnTaskId);
  if (!parsedDepId.success) {
    throw badRequestError("Depends-On Task ID không đúng định dạng UUID.", [
      { field: "dependsOnTaskId", message: "Task ID phụ thuộc không hợp lệ." },
    ]);
  }
  const validDependsOnTaskId = parsedDepId.data;

  return prisma.$transaction(async (tx) => {
    const { task, project } = await assertTaskLeaderAccess(actor, validTaskId, tx, {
      lockForMutation: true,
      advisoryLockKey: (projectId) => `task_dep:${projectId}`,
    });
    assertProjectNotArchivedForTaskMutation(project.status);
    assertTaskNotDoneForMutation(task.status);

    const existing = await tx.taskDependency.findUnique({
      where: {
        taskId_dependsOnTaskId: {
          taskId: task.id,
          dependsOnTaskId: validDependsOnTaskId,
        },
      },
      select: {
        id: true,
        dependsOnTask: {
          select: {
            id: true,
            title: true,
            status: true,
          },
        },
      },
    });

    if (!existing) {
      throw notFoundError("Không tìm thấy liên kết phụ thuộc cần gỡ bỏ.");
    }

    await tx.taskDependency.delete({
      where: { id: existing.id },
    });

    await taskHistoryRepository.appendTaskHistory(
      {
        taskId: task.id,
        actorId: actor.userId,
        action: TaskHistoryAction.DEPENDENCY_REMOVED,
        oldValue: {
          dependsOnTaskId: existing.dependsOnTask.id,
          code: formatTaskCode(existing.dependsOnTask.id),
          title: existing.dependsOnTask.title,
          status: existing.dependsOnTask.status,
        },
      },
      tx
    );

    await tx.task.update({
      where: { id: task.id },
      data: { updatedAt: new Date() },
      select: { id: true },
    });

    return taskRepository.listTaskDependencies(task.id, tx);
  });
}

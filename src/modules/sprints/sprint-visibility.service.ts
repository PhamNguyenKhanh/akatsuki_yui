import "server-only";
import { ProjectStatus, SprintStatus, TaskStatus } from "@prisma/client";
import { acquireProjectShareLock } from "@/lib/db-locks";
import { conflictError, forbiddenError, notFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { isWorkspaceAdmin } from "@/modules/projects/project.access";
import { parseSprintId } from "@/modules/sprints/sprint.access";
import { formatTaskCode } from "@/modules/tasks/task.schema";
import { VISIBLE_TASK_WHERE } from "@/modules/tasks/visibility";
import type { AuthContext } from "@/types/auth";

export interface SprintVisibilityResult {
  sprintId: string;
  projectId: string;
  isHidden: boolean;
  affectedTaskCount?: number;
}

const HIDEABLE_SPRINT_STATUSES = new Set<SprintStatus>([
  SprintStatus.PLANNED,
  SprintStatus.COMPLETED,
  SprintStatus.CANCELLED,
]);

export async function hideSprintService(
  actor: AuthContext,
  sprintId: string
): Promise<SprintVisibilityResult> {
  if (!isWorkspaceAdmin(actor)) {
    throw forbiddenError("Chỉ quản trị viên (ADMIN) mới có quyền ẩn Sprint.");
  }

  const validSprintId = parseSprintId(sprintId);

  return prisma.$transaction(async (tx) => {
    const preSprint = await tx.sprint.findUnique({
      where: { id: validSprintId },
      select: { id: true, projectId: true },
    });

    if (!preSprint) {
      throw notFoundError("Không tìm thấy Sprint yêu cầu.");
    }

    await acquireProjectShareLock(tx, preSprint.projectId);

    const sprint = await tx.sprint.findUnique({
      where: { id: validSprintId },
      select: {
        id: true,
        projectId: true,
        name: true,
        status: true,
        isHidden: true,
        project: {
          select: { status: true },
        },
      },
    });

    if (!sprint) {
      throw notFoundError("Không tìm thấy Sprint yêu cầu.");
    }

    if (sprint.project.status === ProjectStatus.ARCHIVED) {
      throw conflictError("PROJECT_ARCHIVED", "Project đã lưu trữ, không thể ẩn Sprint.");
    }

    if (sprint.isHidden) {
      throw conflictError("CONFLICT", "Sprint này đã ở trạng thái ẩn.");
    }

    if (!HIDEABLE_SPRINT_STATUSES.has(sprint.status)) {
      throw conflictError(
        "CONFLICT",
        "Chỉ có thể ẩn Sprint ở trạng thái PLANNED, COMPLETED hoặc CANCELLED (không thể ẩn Sprint đang ACTIVE)."
      );
    }

    const externalBlockingDeps = await tx.taskDependency.findMany({
      where: {
        dependsOnTask: {
          sprintId: sprint.id,
          status: { not: TaskStatus.DONE },
        },
        task: {
          AND: [
            VISIBLE_TASK_WHERE,
            {
              OR: [{ sprintId: null }, { sprintId: { not: sprint.id } }],
            },
          ],
        },
      },
      select: {
        task: { select: { id: true, title: true } },
      },
      take: 5,
    });

    if (externalBlockingDeps.length > 0) {
      const preview = externalBlockingDeps
        .map((item) => `${formatTaskCode(item.task.id)} (${item.task.title})`)
        .join(", ");
      throw conflictError(
        "CONFLICT",
        `Không thể ẩn Sprint vì có Task chưa hoàn thành bên trong đang là tiền điều kiện của Task bên ngoài: ${preview}.`
      );
    }

    const affectedTaskCount = await tx.task.count({
      where: { sprintId: sprint.id },
    });

    const now = new Date();
    await tx.sprint.update({
      where: { id: sprint.id },
      data: {
        isHidden: true,
        hiddenAt: now,
        hiddenById: actor.userId,
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: "SPRINT_HIDDEN",
        entityType: "Sprint",
        entityId: sprint.id,
        oldValue: { isHidden: false, status: sprint.status },
        newValue: {
          isHidden: true,
          hiddenAt: now.toISOString(),
          projectId: sprint.projectId,
          name: sprint.name,
          affectedTaskCount,
        },
      },
    });

    return {
      sprintId: sprint.id,
      projectId: sprint.projectId,
      isHidden: true,
      affectedTaskCount,
    };
  });
}

export async function unhideSprintService(
  actor: AuthContext,
  sprintId: string
): Promise<SprintVisibilityResult> {
  if (!isWorkspaceAdmin(actor)) {
    throw forbiddenError("Chỉ quản trị viên (ADMIN) mới có quyền hiện lại Sprint.");
  }

  const validSprintId = parseSprintId(sprintId);

  return prisma.$transaction(async (tx) => {
    const preSprint = await tx.sprint.findUnique({
      where: { id: validSprintId },
      select: { id: true, projectId: true },
    });

    if (!preSprint) {
      throw notFoundError("Không tìm thấy Sprint yêu cầu.");
    }

    await acquireProjectShareLock(tx, preSprint.projectId);

    const sprint = await tx.sprint.findUnique({
      where: { id: validSprintId },
      select: {
        id: true,
        projectId: true,
        name: true,
        status: true,
        isHidden: true,
        hiddenAt: true,
        project: {
          select: { status: true },
        },
      },
    });

    if (!sprint) {
      throw notFoundError("Không tìm thấy Sprint yêu cầu.");
    }

    if (sprint.project.status === ProjectStatus.ARCHIVED) {
      throw conflictError(
        "PROJECT_ARCHIVED",
        "Project đã lưu trữ, không thể hiện lại Sprint."
      );
    }

    if (!sprint.isHidden) {
      throw conflictError("CONFLICT", "Sprint này hiện không bị ẩn.");
    }

    await tx.sprint.update({
      where: { id: sprint.id },
      data: {
        isHidden: false,
        hiddenAt: null,
        hiddenById: null,
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: "SPRINT_UNHIDDEN",
        entityType: "Sprint",
        entityId: sprint.id,
        oldValue: {
          isHidden: true,
          hiddenAt: sprint.hiddenAt?.toISOString() ?? null,
        },
        newValue: {
          isHidden: false,
          projectId: sprint.projectId,
          name: sprint.name,
        },
      },
    });

    return {
      sprintId: sprint.id,
      projectId: sprint.projectId,
      isHidden: false,
    };
  });
}

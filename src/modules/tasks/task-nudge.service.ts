import "server-only";
import {
  NotificationType,
  ProjectMemberRole,
  ProjectStatus,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import {
  badRequestError,
  conflictError,
  forbiddenError,
  notFoundError,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getUserNotificationsChannel, PUSHER_EVENTS } from "@/lib/pusher-channels";
import { triggerPusherEvent } from "@/lib/pusher-server";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import { assertProjectReadAccess } from "@/modules/projects/project.access";
import { parseTaskId } from "@/modules/tasks/task.access";
import {
  computeCooldownRemainingMinutes,
  formatTaskCode,
  NUDGE_COOLDOWN_MINUTES,
  NUDGE_COOLDOWN_MS,
} from "@/modules/tasks/task-stale.service";
import type { AuthContext } from "@/types/auth";

export interface NudgeTaskResultDTO {
  taskId: string;
  nudgedCount: number;
  lastNudgedAt: string;
  cooldownMinutes: number;
}

export async function nudgeTaskService(
  actor: AuthContext,
  rawTaskId: string,
  now: Date = new Date()
): Promise<NudgeTaskResultDTO> {
  assertPermission(actor, PERMISSIONS.TASK_READ);
  const taskId = parseTaskId(rawTaskId);

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      title: true,
      status: true,
      isHidden: true,
      lastNudgedAt: true,
      project: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
      assignees: {
        where: { removedAt: null },
        select: {
          userId: true,
          user: { select: { status: true } },
        },
      },
    },
  });

  if (!task || task.isHidden) {
    throw notFoundError("Không tìm thấy Task yêu cầu.");
  }

  // Ensures the actor is an active member of the project (or Admin)
  await assertProjectReadAccess(actor, task.projectId);

  if (task.project.status === ProjectStatus.ARCHIVED) {
    throw forbiddenError("Không thể gửi nhắc nhẹ cho Task trong Project đã lưu trữ (ARCHIVED).");
  }

  if (task.status !== TaskStatus.IN_PROGRESS && task.status !== TaskStatus.REVIEW) {
    throw badRequestError(
      "Chỉ hỗ trợ nhắc nhẹ cho Task đang thực hiện (In Progress) hoặc đang chờ duyệt (Review)."
    );
  }

  // Determine recipients based on Task status (excluding the actor)
  const recipientIdSet = new Set<string>();

  if (task.status === TaskStatus.IN_PROGRESS) {
    for (const assignee of task.assignees) {
      if (assignee.user.status === UserStatus.ACTIVE && assignee.userId !== actor.userId) {
        recipientIdSet.add(assignee.userId);
      }
    }
    if (recipientIdSet.size === 0) {
      throw badRequestError(
        "Task chưa có thành viên thực hiện nào khác để gửi nhắc nhẹ."
      );
    }
  } else {
    // TaskStatus.REVIEW -> notify project Leaders + active workspace Admins
    const [leaders, admins] = await Promise.all([
      prisma.projectMember.findMany({
        where: {
          projectId: task.projectId,
          projectRole: ProjectMemberRole.LEADER,
          leftAt: null,
          user: { status: UserStatus.ACTIVE },
        },
        select: { userId: true },
      }),
      prisma.user.findMany({
        where: {
          status: UserStatus.ACTIVE,
          userRoles: {
            some: {
              role: { name: ROLES.ADMIN },
            },
          },
        },
        select: { id: true },
      }),
    ]);

    for (const leader of leaders) {
      if (leader.userId !== actor.userId) {
        recipientIdSet.add(leader.userId);
      }
    }
    for (const admin of admins) {
      if (admin.id !== actor.userId) {
        recipientIdSet.add(admin.id);
      }
    }

    if (recipientIdSet.size === 0) {
      throw badRequestError(
        "Không có Leader hoặc Admin nào khác để gửi nhắc duyệt Task này."
      );
    }
  }

  const recipientIds = Array.from(recipientIdSet);
  const taskCode = formatTaskCode(task.id);
  const targetUrl = `/projects/${task.projectId}/tasks/${task.id}`;
  const isReview = task.status === TaskStatus.REVIEW;
  const title = isReview
    ? `👋 Nhắc duyệt Task ${taskCode}`
    : `👋 Nhắc nhẹ tiến độ Task ${taskCode}`;
  const message = isReview
    ? `${actor.fullName} vừa nhắc nhẹ bạn duyệt Task "${task.title}" trong dự án ${task.project.name}.`
    : `${actor.fullName} vừa nhắc nhẹ cập nhật tiến độ Task "${task.title}" trong dự án ${task.project.name}.`;

  const cooldownCutoff = new Date(now.getTime() - NUDGE_COOLDOWN_MS);

  const createdNotifications = await prisma.$transaction(async (tx) => {
    const claimed = await tx.task.updateMany({
      where: {
        id: task.id,
        OR: [{ lastNudgedAt: null }, { lastNudgedAt: { lte: cooldownCutoff } }],
      },
      data: { lastNudgedAt: now },
    });

    if (claimed.count === 0) {
      const latestTask = await tx.task.findUnique({
        where: { id: task.id },
        select: { lastNudgedAt: true },
      });
      const remaining = Math.max(
        1,
        computeCooldownRemainingMinutes(latestTask?.lastNudgedAt ?? task.lastNudgedAt, now)
      );
      throw conflictError(
        "CONFLICT",
        `Task này vừa được nhắc nhẹ gần đây. Vui lòng thử lại sau ${remaining} phút.`
      );
    }

    const notifications = [];
    for (const recipientUserId of recipientIds) {
      const created = await tx.notification.create({
        data: {
          userId: recipientUserId,
          actorId: actor.userId,
          type: NotificationType.TASK_NUDGE,
          title,
          message,
          entityType: "Task",
          entityId: task.id,
          targetUrl,
        },
        select: {
          id: true,
          userId: true,
          title: true,
          message: true,
          targetUrl: true,
        },
      });
      notifications.push(created);
    }

    return notifications;
  });

  // Dispatch realtime in-app Pusher events only (no email)
  await Promise.allSettled(
    createdNotifications.map((item) =>
      triggerPusherEvent(
        getUserNotificationsChannel(item.userId),
        PUSHER_EVENTS.NOTIFICATION_CREATED,
        {
          notificationId: item.id,
          title: item.title,
          message: item.message,
          targetUrl: item.targetUrl,
        }
      )
    )
  );

  return {
    taskId: task.id,
    nudgedCount: createdNotifications.length,
    lastNudgedAt: now.toISOString(),
    cooldownMinutes: NUDGE_COOLDOWN_MINUTES,
  };
}

import "server-only";
import { NotificationType, TaskHistoryAction, UserStatus } from "@prisma/client";
import { z } from "zod";
import { badRequestError, forbiddenError, notFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { getUserNotificationsChannel, PUSHER_EVENTS } from "@/lib/pusher-channels";
import { getPusherServer } from "@/lib/pusher-server";
import { sanitizeInternalTargetPath } from "@/lib/safe-url";
import { formatHcmDateTimeVi } from "@/lib/timezone";
import { uuidSchema } from "@/lib/validations/common";
import { ROLES } from "@/modules/authorization/constants";
import { isWorkspaceAdmin } from "@/modules/projects/project.access";
import type { AuthContext } from "@/types/auth";

export const PRESENCE_COOLDOWN_MS = 10 * 60 * 1000;
export const MAX_PRESENCE_RECORDS_PER_USER = 5;
export const PRESENCE_ACTIVITY_ACTION = "USER_ONLINE" as const;

const pingPresenceSchema = z.object({
  path: z.string().trim().max(255).optional(),
});

export interface PingPresenceResult {
  notified: boolean;
  lastSeenAt: string;
  cooldownEndsAt: string | null;
}

export interface PresenceNotificationDTO {
  id: string;
  actorId: string | null;
  actorName: string | null;
  title: string;
  message: string;
  isRead: boolean;
  targetUrl: string | null;
  createdAt: string;
}

export interface AdminPresenceMemberDTO {
  id: string;
  fullName: string;
  email: string;
  roles: string[];
  lastSeenAt: string | null;
  lastActivePath: string | null;
  lastOnlineNotifiedAt: string | null;
}

export interface AdminPresenceTimelineItemDTO {
  id: string;
  kind: "ONLINE" | "TASK" | "COMMENT" | "ACTIVITY";
  title: string;
  description: string | null;
  projectName: string | null;
  targetUrl: string | null;
  createdAt: string;
}

export interface AdminPresenceOverviewDTO {
  members: AdminPresenceMemberDTO[];
  selectedUserId: string | null;
  recentOnlineLogs: AdminPresenceTimelineItemDTO[];
  recentWorkActivities: AdminPresenceTimelineItemDTO[];
}

function assertAdmin(actor: AuthContext): void {
  if (!isWorkspaceAdmin(actor)) {
    throw forbiddenError("Chỉ quản trị viên (ADMIN) mới có quyền xem thông tin trực tuyến.");
  }
}

function normalizePresencePath(rawPath?: string): string {
  const safe = sanitizeInternalTargetPath(rawPath);
  if (!safe) return "/dashboard";
  return safe.slice(0, 255);
}

function formatTaskHistoryShort(action: TaskHistoryAction, taskTitle: string): string {
  switch (action) {
    case TaskHistoryAction.CREATED:
      return `Tạo Task "${taskTitle}"`;
    case TaskHistoryAction.INFO_UPDATED:
      return `Cập nhật thông tin Task "${taskTitle}"`;
    case TaskHistoryAction.PROGRESS_UPDATED:
      return `Cập nhật tiến độ Task "${taskTitle}"`;
    case TaskHistoryAction.STATUS_CHANGED:
      return `Đổi trạng thái Task "${taskTitle}"`;
    case TaskHistoryAction.REVIEW_SUBMITTED:
      return `Gửi Review Task "${taskTitle}"`;
    case TaskHistoryAction.REVIEW_APPROVED:
      return `Duyệt Review Task "${taskTitle}"`;
    case TaskHistoryAction.REVIEW_REJECTED:
      return `Từ chối Review Task "${taskTitle}"`;
    case TaskHistoryAction.ASSIGNEE_ADDED:
      return `Phân công Task "${taskTitle}"`;
    case TaskHistoryAction.ASSIGNEE_REMOVED:
      return `Gỡ phân công Task "${taskTitle}"`;
    case TaskHistoryAction.DEPENDENCY_ADDED:
      return `Thêm phụ thuộc cho Task "${taskTitle}"`;
    case TaskHistoryAction.DEPENDENCY_REMOVED:
      return `Gỡ phụ thuộc khỏi Task "${taskTitle}"`;
    case TaskHistoryAction.SPRINT_ASSIGNED:
      return `Đưa Task "${taskTitle}" vào Sprint`;
    case TaskHistoryAction.SPRINT_REMOVED:
      return `Gỡ Task "${taskTitle}" khỏi Sprint`;
    case TaskHistoryAction.SPRINT_MOVED:
      return `Chuyển Sprint cho Task "${taskTitle}"`;
    case TaskHistoryAction.HIDDEN:
      return `Ẩn Task "${taskTitle}"`;
    case TaskHistoryAction.UNHIDDEN:
      return `Hiện lại Task "${taskTitle}"`;
    default:
      return `Cập nhật Task "${taskTitle}"`;
  }
}

export async function pingUserPresenceService(
  actor: AuthContext,
  rawInput: unknown,
  now: Date = new Date()
): Promise<PingPresenceResult> {
  const parsed = pingPresenceSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw badRequestError("Dữ liệu presence không hợp lệ.");
  }

  const safePath = normalizePresencePath(parsed.data.path);

  // Admins update their own lastSeenAt silently without sending presence notifications.
  if (isWorkspaceAdmin(actor)) {
    await prisma.user.update({
      where: { id: actor.userId },
      data: {
        lastSeenAt: now,
        lastActivePath: safePath,
      },
      select: { id: true },
    });

    return {
      notified: false,
      lastSeenAt: now.toISOString(),
      cooldownEndsAt: null,
    };
  }

  const cutoff = new Date(now.getTime() - PRESENCE_COOLDOWN_MS);
  const timeLabel = formatHcmDateTimeVi(now);
  const targetUrl = `/admin/presence?userId=${actor.userId}`;
  const notifTitle = `${actor.fullName} đang hoạt động`;
  const notifMessage = `Vừa truy cập ${safePath} lúc ${timeLabel}`;

  const txResult = await prisma.$transaction(async (tx) => {
    // Atomic cooldown claim prevents duplicate notifications across multiple simultaneous tabs.
    const claimed = await tx.user.updateMany({
      where: {
        id: actor.userId,
        OR: [{ lastOnlineNotifiedAt: null }, { lastOnlineNotifiedAt: { lte: cutoff } }],
      },
      data: {
        lastSeenAt: now,
        lastActivePath: safePath,
        lastOnlineNotifiedAt: now,
      },
    });

    if (claimed.count === 0) {
      const existingUser = await tx.user.update({
        where: { id: actor.userId },
        data: {
          lastSeenAt: now,
          lastActivePath: safePath,
        },
        select: { lastOnlineNotifiedAt: true },
      });

      return {
        notified: false,
        cooldownEndsAt: existingUser.lastOnlineNotifiedAt
          ? new Date(existingUser.lastOnlineNotifiedAt.getTime() + PRESENCE_COOLDOWN_MS)
          : null,
        notifiedAdminIds: [] as string[],
      };
    }

    // 1. Enforce rolling cap of 5 USER_ONLINE records per user in ActivityLog
    const overflowActivityLogs = await tx.activityLog.findMany({
      where: {
        userId: actor.userId,
        action: PRESENCE_ACTIVITY_ACTION,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: MAX_PRESENCE_RECORDS_PER_USER - 1,
      select: { id: true },
    });

    if (overflowActivityLogs.length > 0) {
      await tx.activityLog.deleteMany({
        where: { id: { in: overflowActivityLogs.map((row) => row.id) } },
      });
    }

    await tx.activityLog.create({
      data: {
        userId: actor.userId,
        action: PRESENCE_ACTIVITY_ACTION,
        entityType: "User",
        entityId: actor.userId,
        description: `Truy cập trang ${safePath}`,
      },
    });

    // 2. Notify every active ADMIN, enforcing rolling cap of 5 USER_ONLINE notifications per actor per admin
    const adminUsers = await tx.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        id: { not: actor.userId },
        userRoles: {
          some: {
            role: { name: ROLES.ADMIN },
          },
        },
      },
      select: { id: true },
    });

    const notifiedAdminIds: string[] = [];
    for (const admin of adminUsers) {
      const overflowNotifications = await tx.notification.findMany({
        where: {
          userId: admin.id,
          actorId: actor.userId,
          type: NotificationType.USER_ONLINE,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: MAX_PRESENCE_RECORDS_PER_USER - 1,
        select: { id: true },
      });

      if (overflowNotifications.length > 0) {
        await tx.notification.deleteMany({
          where: { id: { in: overflowNotifications.map((row) => row.id) } },
        });
      }

      await tx.notification.create({
        data: {
          userId: admin.id,
          actorId: actor.userId,
          type: NotificationType.USER_ONLINE,
          entityType: "User",
          entityId: actor.userId,
          title: notifTitle,
          message: notifMessage,
          targetUrl,
          isRead: false,
        },
        select: { id: true },
      });

      notifiedAdminIds.push(admin.id);
    }

    return {
      notified: true,
      cooldownEndsAt: new Date(now.getTime() + PRESENCE_COOLDOWN_MS),
      notifiedAdminIds,
    };
  });

  if (txResult.notified && txResult.notifiedAdminIds.length > 0) {
    const pusher = getPusherServer();
    if (pusher) {
      await Promise.all(
        txResult.notifiedAdminIds.map((adminId) =>
          pusher
            .trigger(
              getUserNotificationsChannel(adminId),
              PUSHER_EVENTS.PRESENCE_ONLINE_NOTIFICATION,
              {
                actorId: actor.userId,
                actorName: actor.fullName,
                title: notifTitle,
                message: notifMessage,
                targetUrl,
                createdAt: now.toISOString(),
              }
            )
            .catch((err) => {
              logger.warn("Failed to emit Pusher presence notification", {
                adminId,
                error: err instanceof Error ? err.message : String(err),
              });
            })
        )
      );
    }
  }

  return {
    notified: txResult.notified,
    lastSeenAt: now.toISOString(),
    cooldownEndsAt: txResult.cooldownEndsAt ? txResult.cooldownEndsAt.toISOString() : null,
  };
}

export async function listAdminPresenceNotificationsService(
  actor: AuthContext,
  limit = 30
): Promise<{ items: PresenceNotificationDTO[]; unreadCount: number }> {
  assertAdmin(actor);
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 100);

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: {
        userId: actor.userId,
        type: NotificationType.USER_ONLINE,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: safeLimit,
      select: {
        id: true,
        actorId: true,
        title: true,
        message: true,
        isRead: true,
        targetUrl: true,
        createdAt: true,
        actor: {
          select: { fullName: true },
        },
      },
    }),
    prisma.notification.count({
      where: {
        userId: actor.userId,
        type: NotificationType.USER_ONLINE,
        isRead: false,
      },
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actor?.fullName ?? null,
      title: row.title,
      message: row.message,
      isRead: row.isRead,
      targetUrl: row.targetUrl,
      createdAt: row.createdAt.toISOString(),
    })),
    unreadCount,
  };
}

export async function markAdminPresenceNotificationReadService(
  actor: AuthContext,
  notificationId: string
): Promise<{ unreadCount: number }> {
  assertAdmin(actor);
  const parsedId = uuidSchema.safeParse(notificationId);
  if (!parsedId.success) {
    throw badRequestError("ID thông báo không hợp lệ.");
  }

  const updated = await prisma.notification.updateMany({
    where: {
      id: parsedId.data,
      userId: actor.userId,
      type: NotificationType.USER_ONLINE,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  if (updated.count === 0) {
    throw notFoundError("Không tìm thấy thông báo trực tuyến.");
  }

  const unreadCount = await prisma.notification.count({
    where: {
      userId: actor.userId,
      type: NotificationType.USER_ONLINE,
      isRead: false,
    },
  });

  return { unreadCount };
}

export async function markAllAdminPresenceNotificationsReadService(
  actor: AuthContext
): Promise<{ updatedCount: number }> {
  assertAdmin(actor);

  const result = await prisma.notification.updateMany({
    where: {
      userId: actor.userId,
      type: NotificationType.USER_ONLINE,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return { updatedCount: result.count };
}

export async function getAdminPresenceOverviewService(
  actor: AuthContext,
  requestedUserId?: string
): Promise<AdminPresenceOverviewDTO> {
  assertAdmin(actor);

  const userRows = await prisma.user.findMany({
    where: { status: UserStatus.ACTIVE },
    orderBy: [{ lastSeenAt: { sort: "desc", nulls: "last" } }, { fullName: "asc" }],
    select: {
      id: true,
      fullName: true,
      email: true,
      lastSeenAt: true,
      lastActivePath: true,
      lastOnlineNotifiedAt: true,
      userRoles: {
        select: {
          role: { select: { name: true } },
        },
      },
    },
  });

  const members: AdminPresenceMemberDTO[] = userRows.map((row) => ({
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    roles: row.userRoles.map((ur) => ur.role.name),
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
    lastActivePath: row.lastActivePath,
    lastOnlineNotifiedAt: row.lastOnlineNotifiedAt ? row.lastOnlineNotifiedAt.toISOString() : null,
  }));

  const validRequestedId =
    requestedUserId && uuidSchema.safeParse(requestedUserId).success ? requestedUserId : null;
  const selectedMember =
    (validRequestedId ? members.find((m) => m.id === validRequestedId) : null) ??
    members.find((m) => !m.roles.includes(ROLES.ADMIN)) ??
    members[0] ??
    null;

  if (!selectedMember) {
    return {
      members,
      selectedUserId: null,
      recentOnlineLogs: [],
      recentWorkActivities: [],
    };
  }

  const targetUserId = selectedMember.id;
  const [onlineLogs, taskHistories, comments, otherActivityLogs] = await Promise.all([
    prisma.activityLog.findMany({
      where: {
        userId: targetUserId,
        action: PRESENCE_ACTIVITY_ACTION,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MAX_PRESENCE_RECORDS_PER_USER,
      select: {
        id: true,
        description: true,
        createdAt: true,
      },
    }),
    prisma.taskHistory.findMany({
      where: { actorId: targetUserId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
      select: {
        id: true,
        action: true,
        reason: true,
        createdAt: true,
        task: {
          select: {
            id: true,
            title: true,
            projectId: true,
            project: { select: { name: true } },
          },
        },
      },
    }),
    prisma.taskComment.findMany({
      where: { authorId: targetUserId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10,
      select: {
        id: true,
        content: true,
        createdAt: true,
        task: {
          select: {
            id: true,
            title: true,
            projectId: true,
            project: { select: { name: true } },
          },
        },
      },
    }),
    prisma.activityLog.findMany({
      where: {
        userId: targetUserId,
        action: { not: PRESENCE_ACTIVITY_ACTION },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        projectId: true,
        description: true,
        createdAt: true,
        project: { select: { name: true } },
      },
    }),
  ]);

  const recentOnlineLogs: AdminPresenceTimelineItemDTO[] = onlineLogs.map((log) => ({
    id: `online:${log.id}`,
    kind: "ONLINE",
    title: log.description ?? "Truy cập hệ thống",
    description: null,
    projectName: null,
    targetUrl: null,
    createdAt: log.createdAt.toISOString(),
  }));

  const workItems: AdminPresenceTimelineItemDTO[] = [
    ...taskHistories.map((item) => ({
      id: `task:${item.id}`,
      kind: "TASK" as const,
      title: formatTaskHistoryShort(item.action, item.task.title),
      description: item.reason,
      projectName: item.task.project.name,
      targetUrl: `/projects/${item.task.projectId}/tasks/${item.task.id}`,
      createdAt: item.createdAt.toISOString(),
    })),
    ...comments.map((item) => ({
      id: `comment:${item.id}`,
      kind: "COMMENT" as const,
      title: `Bình luận trong Task "${item.task.title}"`,
      description: item.content.length > 140 ? `${item.content.slice(0, 140)}…` : item.content,
      projectName: item.task.project.name,
      targetUrl: `/projects/${item.task.projectId}/tasks/${item.task.id}`,
      createdAt: item.createdAt.toISOString(),
    })),
    ...otherActivityLogs.map((item) => ({
      id: `act:${item.id}`,
      kind: "ACTIVITY" as const,
      title: item.description ?? item.action,
      description: item.description ? item.action : null,
      projectName: item.project?.name ?? null,
      targetUrl:
        item.projectId && item.entityType === "Sprint" && item.entityId
          ? `/projects/${item.projectId}/sprints/${item.entityId}`
          : item.projectId
            ? `/projects/${item.projectId}`
            : null,
      createdAt: item.createdAt.toISOString(),
    })),
  ];

  workItems.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    members,
    selectedUserId: selectedMember.id,
    recentOnlineLogs,
    recentWorkActivities: workItems.slice(0, 25),
  };
}

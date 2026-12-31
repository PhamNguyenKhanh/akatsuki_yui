import "server-only";
import { NotificationType, UserStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/modules/authorization/constants";

export const presenceRepository = {
  updateUserLastSeen(
    params: { userId: string; lastSeenAt: Date; lastActivePath: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.user.update({
      where: { id: params.userId },
      data: {
        lastSeenAt: params.lastSeenAt,
        lastActivePath: params.lastActivePath,
      },
      select: { id: true },
    });
  },

  claimOnlineNotificationCooldown(
    params: { userId: string; cutoff: Date; now: Date; safePath: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.user.updateMany({
      where: {
        id: params.userId,
        OR: [{ lastOnlineNotifiedAt: null }, { lastOnlineNotifiedAt: { lte: params.cutoff } }],
      },
      data: {
        lastSeenAt: params.now,
        lastActivePath: params.safePath,
        lastOnlineNotifiedAt: params.now,
      },
    });
  },

  updateUserLastSeenAndGetNotifiedAt(
    params: { userId: string; lastSeenAt: Date; lastActivePath: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.user.update({
      where: { id: params.userId },
      data: {
        lastSeenAt: params.lastSeenAt,
        lastActivePath: params.lastActivePath,
      },
      select: { lastOnlineNotifiedAt: true },
    });
  },

  findOverflowPresenceActivityLogIds(
    params: { userId: string; action: string; skip: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.activityLog.findMany({
      where: {
        userId: params.userId,
        action: params.action,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: params.skip,
      select: { id: true },
    });
  },

  deleteActivityLogsByIds(ids: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.activityLog.deleteMany({
      where: { id: { in: ids } },
    });
  },

  createPresenceActivityLog(
    params: { userId: string; action: string; description: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.activityLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: "User",
        entityId: params.userId,
        description: params.description,
      },
    });
  },

  findActiveAdminRecipientIds(excludeUserId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        id: { not: excludeUserId },
        userRoles: {
          some: {
            role: { name: ROLES.ADMIN },
          },
        },
      },
      select: { id: true },
    });
  },

  findOverflowPresenceNotificationIds(
    params: { adminId: string; actorId: string; skip: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.notification.findMany({
      where: {
        userId: params.adminId,
        actorId: params.actorId,
        type: NotificationType.USER_ONLINE,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: params.skip,
      select: { id: true },
    });
  },

  deleteNotificationsByIds(ids: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.notification.deleteMany({
      where: { id: { in: ids } },
    });
  },

  createPresenceNotification(
    params: {
      userId: string;
      actorId: string;
      title: string;
      message: string;
      targetUrl: string;
    },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.notification.create({
      data: {
        userId: params.userId,
        actorId: params.actorId,
        type: NotificationType.USER_ONLINE,
        entityType: "User",
        entityId: params.actorId,
        title: params.title,
        message: params.message,
        targetUrl: params.targetUrl,
        isRead: false,
      },
      select: { id: true },
    });
  },

  findAdminPresenceNotifications(
    params: { userId: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.notification.findMany({
      where: {
        userId: params.userId,
        type: NotificationType.USER_ONLINE,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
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
    });
  },

  countUnreadAdminPresenceNotifications(userId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.notification.count({
      where: {
        userId,
        type: NotificationType.USER_ONLINE,
        isRead: false,
      },
    });
  },

  markPresenceNotificationRead(
    params: { notificationId: string; userId: string; readAt: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.notification.updateMany({
      where: {
        id: params.notificationId,
        userId: params.userId,
        type: NotificationType.USER_ONLINE,
      },
      data: {
        isRead: true,
        readAt: params.readAt,
      },
    });
  },

  markAllPresenceNotificationsRead(
    params: { userId: string; readAt: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.notification.updateMany({
      where: {
        userId: params.userId,
        type: NotificationType.USER_ONLINE,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: params.readAt,
      },
    });
  },

  findActiveUsersForPresenceOverview(tx: Prisma.TransactionClient = prisma) {
    return tx.user.findMany({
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
  },

  findRecentOnlineLogs(
    params: { userId: string; action: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.activityLog.findMany({
      where: {
        userId: params.userId,
        action: params.action,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
      select: {
        id: true,
        description: true,
        createdAt: true,
      },
    });
  },

  findRecentTaskHistories(
    params: { userId: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskHistory.findMany({
      where: { actorId: params.userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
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
    });
  },

  findRecentTaskComments(
    params: { userId: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskComment.findMany({
      where: { authorId: params.userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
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
    });
  },

  findRecentOtherActivityLogs(
    params: { userId: string; excludeAction: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.activityLog.findMany({
      where: {
        userId: params.userId,
        action: { not: params.excludeAction },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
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
    });
  },
};

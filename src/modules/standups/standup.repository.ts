import "server-only";
import {
  NotificationType,
  ProjectMemberRole,
  TaskStatus,
  UserStatus,
  type Prisma,
} from "@prisma/client";
import { VISIBLE_TASK_WHERE } from "@/lib/domain-primitives";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/modules/authorization/constants";

export const standupRepository = {
  findRecentTaskHistoriesForSuggestions(
    params: { userId: string; projectId: string; since: Date; take?: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskHistory.findMany({
      where: {
        actorId: params.userId,
        createdAt: { gte: params.since },
        task: {
          projectId: params.projectId,
          ...VISIBLE_TASK_WHERE,
        },
      },
      orderBy: { createdAt: "desc" },
      take: params.take ?? 30,
      select: {
        action: true,
        task: {
          select: { id: true, title: true, status: true },
        },
      },
    });
  },

  findCompletedSubtasksForSuggestions(
    params: { userId: string; projectId: string; since: Date; take?: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskSubtask.findMany({
      where: {
        completedById: params.userId,
        isCompleted: true,
        completedAt: { gte: params.since },
        task: {
          projectId: params.projectId,
          ...VISIBLE_TASK_WHERE,
        },
      },
      orderBy: { completedAt: "desc" },
      take: params.take ?? 15,
      select: {
        title: true,
        task: { select: { id: true, title: true } },
      },
    });
  },

  findActiveAssignedTasksForSuggestions(
    params: { userId: string; projectId: string; take?: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.task.findMany({
      where: {
        projectId: params.projectId,
        ...VISIBLE_TASK_WHERE,
        status: { in: [TaskStatus.IN_PROGRESS, TaskStatus.TODO] },
        assignees: {
          some: { userId: params.userId, removedAt: null },
        },
      },
      orderBy: [{ status: "desc" }, { deadline: "asc" }],
      take: params.take ?? 8,
      select: {
        id: true,
        title: true,
        status: true,
      },
    });
  },

  findDailyStandupsByProjectAndDate(
    params: { projectId: string; standupDate: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.dailyStandup.findMany({
      where: {
        projectId: params.projectId,
        standupDate: params.standupDate,
      },
      orderBy: [{ hasBlocker: "desc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        userId: true,
        standupDate: true,
        yesterdaySummary: true,
        todayPlan: true,
        blockers: true,
        hasBlocker: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, fullName: true } },
      },
    });
  },

  findActiveProjectMembers(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.projectMember.findMany({
      where: {
        projectId,
        leftAt: null,
        user: { status: UserStatus.ACTIVE },
      },
      select: {
        userId: true,
        projectRole: true,
        user: { select: { fullName: true } },
      },
      orderBy: { joinedAt: "asc" },
    });
  },

  findActiveMembership(
    params: { projectId: string; userId: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.projectMember.findFirst({
      where: { projectId: params.projectId, userId: params.userId, leftAt: null },
      select: { projectRole: true },
    });
  },

  findStandupByUniqueKey(
    params: { projectId: string; userId: string; standupDate: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.dailyStandup.findUnique({
      where: {
        projectId_userId_standupDate: {
          projectId: params.projectId,
          userId: params.userId,
          standupDate: params.standupDate,
        },
      },
      select: { id: true, blockers: true, hasBlocker: true },
    });
  },

  findActiveProjectLeaderIds(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.projectMember.findMany({
      where: {
        projectId,
        projectRole: ProjectMemberRole.LEADER,
        leftAt: null,
        user: { status: UserStatus.ACTIVE },
      },
      select: { userId: true },
    });
  },

  findActiveAdminIds(tx: Prisma.TransactionClient = prisma) {
    return tx.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        userRoles: { some: { role: { name: ROLES.ADMIN } } },
      },
      select: { id: true },
    });
  },

  upsertDailyStandup(
    params: {
      projectId: string;
      userId: string;
      standupDate: Date;
      yesterdaySummary: string;
      todayPlan: string;
      blockers: string | null;
      hasBlocker: boolean;
    },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.dailyStandup.upsert({
      where: {
        projectId_userId_standupDate: {
          projectId: params.projectId,
          userId: params.userId,
          standupDate: params.standupDate,
        },
      },
      create: {
        projectId: params.projectId,
        userId: params.userId,
        standupDate: params.standupDate,
        yesterdaySummary: params.yesterdaySummary,
        todayPlan: params.todayPlan,
        blockers: params.blockers,
        hasBlocker: params.hasBlocker,
      },
      update: {
        yesterdaySummary: params.yesterdaySummary,
        todayPlan: params.todayPlan,
        blockers: params.blockers,
        hasBlocker: params.hasBlocker,
      },
      select: {
        id: true,
        userId: true,
        yesterdaySummary: true,
        todayPlan: true,
        blockers: true,
        hasBlocker: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  createStandupBlockerNotification(
    params: {
      userId: string;
      actorId: string;
      title: string;
      message: string;
      entityId: string;
      targetUrl: string;
    },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.notification.create({
      data: {
        userId: params.userId,
        actorId: params.actorId,
        type: NotificationType.STANDUP_BLOCKER,
        title: params.title,
        message: params.message,
        entityType: "DailyStandup",
        entityId: params.entityId,
        targetUrl: params.targetUrl,
      },
      select: {
        id: true,
        userId: true,
        title: true,
        message: true,
        targetUrl: true,
      },
    });
  },
};

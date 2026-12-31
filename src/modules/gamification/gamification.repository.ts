import "server-only";
import {
  GamificationBadgeCode,
  KudosSticker,
  ProjectMemberRole,
  SprintStatus,
  TaskHistoryAction,
  TaskStatus,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const kudosSelect = {
  id: true,
  projectId: true,
  taskId: true,
  sticker: true,
  message: true,
  createdAt: true,
  project: {
    select: {
      name: true,
    },
  },
  task: {
    select: {
      title: true,
    },
  },
  sender: {
    select: {
      id: true,
      fullName: true,
      equippedBadgeCode: true,
    },
  },
  recipient: {
    select: {
      id: true,
      fullName: true,
      equippedBadgeCode: true,
    },
  },
} satisfies Prisma.TeamKudosSelect;

export type TeamKudosRecord = Prisma.TeamKudosGetPayload<{ select: typeof kudosSelect }>;

const participantUserSelect = {
  id: true,
  fullName: true,
  equippedBadgeCode: true,
  status: true,
  userRoles: { select: { role: { select: { name: true } } } },
} satisfies Prisma.UserSelect;

const sprintBadgeSelect = {
  badgeCode: true,
  metricSummary: true,
  metricValue: true,
  user: {
    select: {
      id: true,
      fullName: true,
      equippedBadgeCode: true,
    },
  },
} satisfies Prisma.UserBadgeSelect;

export const gamificationRepository = {
  findProjectParticipantSource(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        leaderId: true,
        instructorId: true,
        leader: { select: participantUserSelect },
        instructor: { select: participantUserSelect },
      },
    });
  },

  findProjectMembershipsForParticipants(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.projectMember.findMany({
      where: { projectId },
      select: {
        userId: true,
        projectRole: true,
        leftAt: true,
        user: { select: participantUserSelect },
      },
    });
  },

  findTasksForBadgeScope(
    params: { projectId: string; sprintId: string | null },
    tx: Prisma.TransactionClient = prisma
  ) {
    const taskWhere: Prisma.TaskWhereInput = params.sprintId
      ? { projectId: params.projectId, sprintId: params.sprintId }
      : { projectId: params.projectId };

    return tx.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        deadline: true,
        completedAt: true,
        estimateHours: true,
        assignees: {
          select: {
            userId: true,
            removedAt: true,
          },
        },
      },
    });
  },

  findTaskHistoriesForBadges(taskIds: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.taskHistory.findMany({
      where: {
        taskId: { in: taskIds },
        action: {
          in: [TaskHistoryAction.REVIEW_SUBMITTED, TaskHistoryAction.PROGRESS_UPDATED],
        },
      },
      select: {
        taskId: true,
        actorId: true,
        action: true,
        createdAt: true,
      },
    });
  },

  findTaskReviewsForBadges(taskIds: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.taskReview.findMany({
      where: { taskId: { in: taskIds } },
      select: {
        taskId: true,
        reviewerId: true,
        submittedById: true,
        decision: true,
        reviewedAt: true,
      },
    });
  },

  findTaskCommentsForBadges(taskIds: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.taskComment.findMany({
      where: { taskId: { in: taskIds } },
      select: {
        taskId: true,
        authorId: true,
      },
    });
  },

  findTaskSubtasksForBadges(taskIds: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.taskSubtask.findMany({
      where: { taskId: { in: taskIds } },
      select: {
        taskId: true,
        createdById: true,
        completedById: true,
        isCompleted: true,
      },
    });
  },

  findExtraUsersForBadges(userIds: string[], tx: Prisma.TransactionClient = prisma) {
    return tx.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        fullName: true,
        equippedBadgeCode: true,
        userRoles: { select: { role: { select: { name: true } } } },
      },
    });
  },

  createUserBadgesMany(
    rows: Prisma.UserBadgeCreateManyInput[],
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.userBadge.createMany({
      data: rows,
      skipDuplicates: true,
    });
  },

  findProjectDoneTasksSince(
    params: { projectId: string; since: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.task.findMany({
      where: {
        projectId: params.projectId,
        status: TaskStatus.DONE,
        completedAt: { gte: params.since },
      },
      select: {
        completedAt: true,
        assignees: {
          where: { removedAt: null },
          select: { userId: true },
        },
      },
    });
  },

  findProjectStreakHistoriesSince(
    params: { projectId: string; since: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskHistory.findMany({
      where: {
        task: { projectId: params.projectId },
        action: {
          in: [TaskHistoryAction.REVIEW_SUBMITTED, TaskHistoryAction.REVIEW_APPROVED],
        },
        createdAt: { gte: params.since },
      },
      select: { createdAt: true, actorId: true },
    });
  },

  findProjectCompletedSubtasksSince(
    params: { projectId: string; since: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskSubtask.findMany({
      where: {
        task: { projectId: params.projectId },
        isCompleted: true,
        OR: [
          { completedAt: { gte: params.since } },
          { completedAt: null, updatedAt: { gte: params.since } },
        ],
      },
      select: { completedAt: true, updatedAt: true, completedById: true },
    });
  },

  findActiveSprintWithTaskStatuses(projectId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.sprint.findFirst({
      where: { projectId, status: SprintStatus.ACTIVE },
      select: {
        id: true,
        name: true,
        tasks: {
          select: { status: true },
        },
      },
    });
  },

  findProjectKudos(
    params: { projectId: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.teamKudos.findMany({
      where: { projectId: params.projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
      select: kudosSelect,
    });
  },

  countKudosSentInRange(
    params: { senderId: string; start: Date; end: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.teamKudos.count({
      where: {
        senderId: params.senderId,
        createdAt: { gte: params.start, lte: params.end },
      },
    });
  },

  findSprintInProject(
    params: { sprintId: string; projectId: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.sprint.findFirst({
      where: { id: params.sprintId, projectId: params.projectId },
      select: {
        id: true,
        name: true,
        goal: true,
        status: true,
        startDate: true,
        endDate: true,
        activatedAt: true,
        completedAt: true,
      },
    });
  },

  countKudosByWhere(where: Prisma.TeamKudosWhereInput, tx: Prisma.TransactionClient = prisma) {
    return tx.teamKudos.count({ where });
  },

  findKudosByWhere(
    params: { where: Prisma.TeamKudosWhereInput; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.teamKudos.findMany({
      where: params.where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
      select: kudosSelect,
    });
  },

  findPersistedSprintBadges(sprintId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.userBadge.findMany({
      where: { sprintId },
      select: sprintBadgeSelect,
    });
  },

  findUserForKudosRecipient(userId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, status: true },
    });
  },

  findEligibleRecipientMembership(
    params: { projectId: string; userId: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.projectMember.findFirst({
      where: {
        projectId: params.projectId,
        userId: params.userId,
        leftAt: null,
        projectRole: { not: ProjectMemberRole.INSTRUCTOR },
      },
      select: { id: true },
    });
  },

  findTaskInProjectForKudos(
    params: { taskId: string; projectId: string },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.task.findFirst({
      where: { id: params.taskId, projectId: params.projectId },
      select: { id: true, title: true },
    });
  },

  createKudos(
    params: {
      projectId: string;
      taskId: string | null;
      senderId: string;
      recipientId: string;
      sticker: KudosSticker;
      message: string | null;
    },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.teamKudos.create({
      data: {
        projectId: params.projectId,
        taskId: params.taskId,
        senderId: params.senderId,
        recipientId: params.recipientId,
        sticker: params.sticker,
        message: params.message,
      },
      select: kudosSelect,
    });
  },

  findUserEquippedBadge(userId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.user.findUnique({
      where: { id: userId },
      select: { equippedBadgeCode: true },
    });
  },

  findUserBadgesByUserId(userId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.userBadge.findMany({
      where: { userId },
      orderBy: [{ awardedAt: "desc" }],
      select: {
        id: true,
        projectId: true,
        sprintId: true,
        badgeCode: true,
        metricSummary: true,
        awardedAt: true,
        project: { select: { name: true } },
        sprint: { select: { name: true } },
      },
    });
  },

  findReceivedKudos(
    params: { recipientId: string; take: number },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.teamKudos.findMany({
      where: { recipientId: params.recipientId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.take,
      select: kudosSelect,
    });
  },

  countSentKudos(senderId: string, tx: Prisma.TransactionClient = prisma) {
    return tx.teamKudos.count({
      where: { senderId },
    });
  },

  findPersonalDoneTasksSince(
    params: { userId: string; since: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.task.findMany({
      where: {
        status: TaskStatus.DONE,
        completedAt: { gte: params.since },
        assignees: {
          some: { userId: params.userId, removedAt: null },
        },
      },
      select: { completedAt: true },
    });
  },

  findPersonalStreakHistoriesSince(
    params: { userId: string; since: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskHistory.findMany({
      where: {
        actorId: params.userId,
        action: {
          in: [TaskHistoryAction.REVIEW_SUBMITTED, TaskHistoryAction.REVIEW_APPROVED],
        },
        createdAt: { gte: params.since },
      },
      select: { createdAt: true },
    });
  },

  findPersonalCompletedSubtasksSince(
    params: { userId: string; since: Date },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.taskSubtask.findMany({
      where: {
        completedById: params.userId,
        isCompleted: true,
        OR: [
          { completedAt: { gte: params.since } },
          { completedAt: null, updatedAt: { gte: params.since } },
        ],
      },
      select: { completedAt: true, updatedAt: true },
    });
  },

  findEarnedUserBadge(
    params: { userId: string; badgeCode: GamificationBadgeCode },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.userBadge.findFirst({
      where: {
        userId: params.userId,
        badgeCode: params.badgeCode,
      },
      select: { id: true },
    });
  },

  updateUserEquippedBadge(
    params: { userId: string; equippedBadgeCode: GamificationBadgeCode | null },
    tx: Prisma.TransactionClient = prisma
  ) {
    return tx.user.update({
      where: { id: params.userId },
      data: {
        equippedBadgeCode: params.equippedBadgeCode,
      },
      select: { equippedBadgeCode: true },
    });
  },
};

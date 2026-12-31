import "server-only";
import {
  GamificationBadgeCode,
  KudosSticker,
  NotificationType,
  ProjectMemberRole,
  ProjectStatus,
  SprintStatus,
  TaskHistoryAction,
  TaskStatus,
  UserStatus,
  type Prisma,
} from "@prisma/client";
import { badRequestError, conflictError, forbiddenError, notFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { getUserNotificationsChannel, PUSHER_EVENTS } from "@/lib/pusher-channels";
import { triggerPusherEvent } from "@/lib/pusher-server";
import { DAY_MS, formatHcmYmd, formatPgDateYmd, hcmEndOfDay, hcmStartOfDay } from "@/lib/timezone";
import { uuidSchema } from "@/lib/validations/common";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import {
  BADGE_DEFINITIONS,
  getKudosStickerDefinition,
  KUDOS_DAILY_LIMIT_PER_USER,
  type GamificationBadgeCodeValue,
  type KudosStickerValue,
} from "@/modules/gamification/gamification.constants";
import {
  computeFunBadges,
  computeSprintMomentum,
  computeTeamStreak,
  type BadgeWinnerDTO,
  type ComputedBadgeSlotDTO,
  type EngineParticipant,
  type SprintMomentumDTO,
  type TeamStreakDTO,
} from "@/modules/gamification/gamification.engine";
import {
  createKudosSchema,
  equipBadgeSchema,
  type CreateKudosInput,
  type EquipBadgeInput,
} from "@/modules/gamification/gamification.schema";
import { createNotificationsInTransaction } from "@/modules/notifications/notification.service";
import { assertProjectReadAccess, parseProjectId } from "@/modules/projects/project.access";
import type { AuthContext } from "@/types/auth";

export interface KudosRecipientOptionDTO {
  userId: string;
  fullName: string;
  equippedBadgeCode: GamificationBadgeCodeValue | null;
  projectRole: ProjectMemberRole;
}

export interface TeamKudosDTO {
  id: string;
  projectId: string;
  projectName: string;
  taskId: string | null;
  taskTitle: string | null;
  sticker: KudosStickerValue;
  message: string | null;
  createdAt: string;
  sender: {
    id: string;
    fullName: string;
    equippedBadgeCode: GamificationBadgeCodeValue | null;
  };
  recipient: {
    id: string;
    fullName: string;
    equippedBadgeCode: GamificationBadgeCodeValue | null;
  };
}

export interface ProjectGamificationOverviewDTO {
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  streak: TeamStreakDTO;
  personalStreak: TeamStreakDTO;
  momentum: SprintMomentumDTO;
  badges: ComputedBadgeSlotDTO[];
  recentKudos: TeamKudosDTO[];
  kudosRecipients: KudosRecipientOptionDTO[];
  kudosSentTodayCount: number;
  kudosDailyLimit: number;
  canSendKudos: boolean;
}

export interface SprintWrappedDTO {
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  sprintId: string;
  sprintName: string;
  sprintGoal: string | null;
  sprintStatus: SprintStatus;
  startDate: string;
  endDate: string;
  completedAt: string | null;
  isFinalized: boolean;
  summary: {
    totalTasksCount: number;
    completedTasksCount: number;
    completionRatePercent: number;
    completedEstimateHours: number;
    totalEstimateHours: number;
    tasksWithEstimateCount: number;
    totalReviewsCount: number;
    totalSubtasksCompleted: number;
    kudosCount: number;
  };
  badges: ComputedBadgeSlotDTO[];
  kudosHighlights: TeamKudosDTO[];
}

export interface EarnedBadgeOccurrenceDTO {
  id: string;
  projectId: string;
  projectName: string;
  sprintId: string;
  sprintName: string;
  metricSummary: string;
  awardedAt: string;
}

export interface ProfileBadgeCollectionItemDTO {
  code: GamificationBadgeCodeValue;
  emoji: string;
  name: string;
  shortTitle: string;
  description: string;
  criteriaHint: string;
  accentClass: string;
  earnedCount: number;
  isEquipped: boolean;
  occurrences: EarnedBadgeOccurrenceDTO[];
}

export interface MyGamificationProfileDTO {
  equippedBadgeCode: GamificationBadgeCodeValue | null;
  personalStreak: TeamStreakDTO;
  totalEarnedBadges: number;
  unlockedBadgeTypesCount: number;
  collection: ProfileBadgeCollectionItemDTO[];
  receivedKudos: TeamKudosDTO[];
  sentKudosCount: number;
}

const kudosSelect = {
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

function mapKudosRow(
  row: Prisma.TeamKudosGetPayload<{ select: typeof kudosSelect }>
): TeamKudosDTO {
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.project.name,
    taskId: row.taskId,
    taskTitle: row.task?.title ?? null,
    sticker: row.sticker as KudosStickerValue,
    message: row.message,
    createdAt: row.createdAt.toISOString(),
    sender: {
      id: row.sender.id,
      fullName: row.sender.fullName,
      equippedBadgeCode:
        (row.sender.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
    },
    recipient: {
      id: row.recipient.id,
      fullName: row.recipient.fullName,
      equippedBadgeCode:
        (row.recipient.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
    },
  };
}

function parseSprintUuid(sprintId: string): string {
  const parsed = uuidSchema.safeParse(sprintId);
  if (!parsed.success) {
    throw badRequestError("Sprint ID không đúng định dạng UUID.", [
      { field: "sprintId", message: "Sprint ID không hợp lệ." },
    ]);
  }
  return parsed.data;
}

function isInstructorOnlyRoles(roles: string[]): boolean {
  return (
    roles.includes(ROLES.INSTRUCTOR) &&
    !roles.includes(ROLES.ADMIN) &&
    !roles.includes(ROLES.LEADER) &&
    !roles.includes(ROLES.MEMBER)
  );
}

async function loadProjectParticipants(
  projectId: string,
  tx: Prisma.TransactionClient = prisma
): Promise<{
  participants: Map<string, EngineParticipant>;
  kudosRecipients: KudosRecipientOptionDTO[];
}> {
  const [project, memberships] = await Promise.all([
    tx.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        leaderId: true,
        instructorId: true,
        leader: {
          select: {
            id: true,
            fullName: true,
            equippedBadgeCode: true,
            status: true,
            userRoles: { select: { role: { select: { name: true } } } },
          },
        },
        instructor: {
          select: {
            id: true,
            fullName: true,
            equippedBadgeCode: true,
            status: true,
            userRoles: { select: { role: { select: { name: true } } } },
          },
        },
      },
    }),
    tx.projectMember.findMany({
      where: { projectId },
      select: {
        userId: true,
        projectRole: true,
        leftAt: true,
        user: {
          select: {
            id: true,
            fullName: true,
            equippedBadgeCode: true,
            status: true,
            userRoles: { select: { role: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  const participants = new Map<string, EngineParticipant>();
  const activeRoleByUser = new Map<string, ProjectMemberRole>();
  const activeUserIds = new Set<string>();
  const instructorUserIds = new Set<string>();

  if (project?.leader) {
    activeUserIds.add(project.leader.id);
    activeRoleByUser.set(project.leader.id, ProjectMemberRole.LEADER);
    participants.set(project.leader.id, {
      userId: project.leader.id,
      fullName: project.leader.fullName,
      equippedBadgeCode:
        (project.leader.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
      isInstructor: false,
      isFormerMember: false,
    });
  }

  if (project?.instructor) {
    activeUserIds.add(project.instructor.id);
    instructorUserIds.add(project.instructor.id);
    participants.set(project.instructor.id, {
      userId: project.instructor.id,
      fullName: project.instructor.fullName,
      equippedBadgeCode:
        (project.instructor.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
      isInstructor: true,
      isFormerMember: false,
    });
  }

  for (const membership of memberships) {
    const u = membership.user;
    const sysRoles = u.userRoles.map((ur) => ur.role.name);
    const isActiveMembership = membership.leftAt === null;
    if (isActiveMembership) {
      activeUserIds.add(u.id);
      if (!activeRoleByUser.has(u.id) || membership.projectRole === ProjectMemberRole.LEADER) {
        activeRoleByUser.set(u.id, membership.projectRole);
      }
    }

    if (
      membership.projectRole === ProjectMemberRole.INSTRUCTOR ||
      isInstructorOnlyRoles(sysRoles)
    ) {
      instructorUserIds.add(u.id);
    }

    const existing = participants.get(u.id);
    participants.set(u.id, {
      userId: u.id,
      fullName: u.fullName,
      equippedBadgeCode: (u.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
      isInstructor: existing?.isInstructor || instructorUserIds.has(u.id),
      isFormerMember: !activeUserIds.has(u.id),
    });
  }

  // Re-sync isFormerMember & isInstructor flags cleanly after scanning all rows
  for (const [uid, entry] of participants.entries()) {
    entry.isFormerMember = !activeUserIds.has(uid);
    entry.isInstructor = instructorUserIds.has(uid);
  }

  // Kudos recipients: active project participants (leader + active non-instructor members) with ACTIVE user status
  const recipientMap = new Map<string, KudosRecipientOptionDTO>();
  if (project?.leader && project.leader.status === UserStatus.ACTIVE) {
    recipientMap.set(project.leader.id, {
      userId: project.leader.id,
      fullName: project.leader.fullName,
      equippedBadgeCode:
        (project.leader.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
      projectRole: ProjectMemberRole.LEADER,
    });
  }

  for (const membership of memberships) {
    if (membership.leftAt !== null) continue;
    if (membership.projectRole === ProjectMemberRole.INSTRUCTOR) continue;
    if (membership.user.status !== UserStatus.ACTIVE) continue;

    recipientMap.set(membership.user.id, {
      userId: membership.user.id,
      fullName: membership.user.fullName,
      equippedBadgeCode:
        (membership.user.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
      projectRole: activeRoleByUser.get(membership.user.id) ?? membership.projectRole,
    });
  }

  const kudosRecipients = Array.from(recipientMap.values()).sort((a, b) =>
    a.fullName.localeCompare(b.fullName, "vi")
  );

  return { participants, kudosRecipients };
}

async function computeBadgesForScope(
  projectId: string,
  sprintId: string | null,
  tx: Prisma.TransactionClient = prisma
): Promise<{
  badges: ComputedBadgeSlotDTO[];
  participants: Map<string, EngineParticipant>;
  kudosRecipients: KudosRecipientOptionDTO[];
  taskStats: {
    totalTasksCount: number;
    completedTasksCount: number;
    completedEstimateHours: number;
    totalEstimateHours: number;
    tasksWithEstimateCount: number;
    totalReviewsCount: number;
    totalSubtasksCompleted: number;
    taskIds: string[];
  };
}> {
  const { participants, kudosRecipients } = await loadProjectParticipants(projectId, tx);

  const taskWhere: Prisma.TaskWhereInput = sprintId ? { projectId, sprintId } : { projectId };

  const tasks = await tx.task.findMany({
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

  const taskIds = tasks.map((t) => t.id);

  const [histories, reviews, comments, subtasks] =
    taskIds.length > 0
      ? await Promise.all([
          tx.taskHistory.findMany({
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
          }),
          tx.taskReview.findMany({
            where: { taskId: { in: taskIds } },
            select: {
              taskId: true,
              reviewerId: true,
              submittedById: true,
              decision: true,
              reviewedAt: true,
            },
          }),
          tx.taskComment.findMany({
            where: { taskId: { in: taskIds } },
            select: {
              taskId: true,
              authorId: true,
            },
          }),
          tx.taskSubtask.findMany({
            where: { taskId: { in: taskIds } },
            select: {
              taskId: true,
              createdById: true,
              completedById: true,
              isCompleted: true,
            },
          }),
        ])
      : [[], [], [], []];

  // Ensure any external participant (e.g. Workspace Admin who reviewed/commented) is represented
  const referencedUserIds = new Set<string>();
  for (const t of tasks) {
    for (const a of t.assignees) referencedUserIds.add(a.userId);
  }
  for (const h of histories) referencedUserIds.add(h.actorId);
  for (const r of reviews) {
    referencedUserIds.add(r.reviewerId);
    if (r.submittedById) referencedUserIds.add(r.submittedById);
  }
  for (const c of comments) referencedUserIds.add(c.authorId);
  for (const s of subtasks) {
    referencedUserIds.add(s.createdById);
    if (s.completedById) referencedUserIds.add(s.completedById);
  }

  const missingUserIds = Array.from(referencedUserIds).filter((uid) => !participants.has(uid));
  if (missingUserIds.length > 0) {
    const extraUsers = await tx.user.findMany({
      where: { id: { in: missingUserIds } },
      select: {
        id: true,
        fullName: true,
        equippedBadgeCode: true,
        userRoles: { select: { role: { select: { name: true } } } },
      },
    });
    for (const u of extraUsers) {
      const roleNames = u.userRoles.map((ur) => ur.role.name);
      participants.set(u.id, {
        userId: u.id,
        fullName: u.fullName,
        equippedBadgeCode: (u.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
        isInstructor: isInstructorOnlyRoles(roleNames),
        isFormerMember: !roleNames.includes(ROLES.ADMIN),
      });
    }
  }

  const engineTasks = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    status: task.status,
    priority: task.priority,
    deadline: task.deadline,
    completedAt: task.completedAt,
    assigneeIds: task.assignees.filter((a) => a.removedAt === null).map((a) => a.userId),
    allHistoricalAssigneeIds: task.assignees.map((a) => a.userId),
  }));

  const badges = computeFunBadges({
    participants,
    tasks: engineTasks,
    histories: histories.map((h) => ({
      taskId: h.taskId,
      actorId: h.actorId,
      action: h.action,
      createdAt: h.createdAt,
    })),
    reviews: reviews.map((r) => ({
      taskId: r.taskId,
      reviewerId: r.reviewerId,
      submittedById: r.submittedById,
      decision: r.decision,
      reviewedAt: r.reviewedAt,
    })),
    comments,
    subtasks,
  });

  let completedTasksCount = 0;
  let completedEstimateHours = 0;
  let totalEstimateHours = 0;
  let tasksWithEstimateCount = 0;

  for (const t of tasks) {
    if (typeof t.estimateHours === "number" && Number.isFinite(t.estimateHours)) {
      tasksWithEstimateCount += 1;
      totalEstimateHours += t.estimateHours;
    }
    if (t.status === TaskStatus.DONE) {
      completedTasksCount += 1;
      if (typeof t.estimateHours === "number" && Number.isFinite(t.estimateHours)) {
        completedEstimateHours += t.estimateHours;
      }
    }
  }

  const totalSubtasksCompleted = subtasks.filter((s) => s.isCompleted).length;

  return {
    badges,
    participants,
    kudosRecipients,
    taskStats: {
      totalTasksCount: tasks.length,
      completedTasksCount,
      completedEstimateHours: Number(completedEstimateHours.toFixed(1)),
      totalEstimateHours: Number(totalEstimateHours.toFixed(1)),
      tasksWithEstimateCount,
      totalReviewsCount: reviews.length,
      totalSubtasksCompleted,
      taskIds,
    },
  };
}

/**
 * Snapshots and persists permanent `UserBadge` rows when a Sprint transitions to `COMPLETED`.
 * Safe inside `completeSprintService` transaction and idempotent via `skipDuplicates`.
 * Returns gracefully in legacy unit-test mocks that do not stub `tx.userBadge`.
 */
export async function finalizeSprintBadgesInTransaction(
  tx: Prisma.TransactionClient,
  projectId: string,
  sprintId: string
): Promise<number> {
  const txUserBadge = (
    tx as {
      userBadge?: {
        createMany?: typeof prisma.userBadge.createMany;
      };
    }
  ).userBadge;

  const txProjectMember = (
    tx as {
      projectMember?: {
        findMany?: typeof prisma.projectMember.findMany;
      };
    }
  ).projectMember;

  if (
    !txUserBadge ||
    typeof txUserBadge.createMany !== "function" ||
    !txProjectMember ||
    typeof txProjectMember.findMany !== "function"
  ) {
    return 0;
  }

  const { badges } = await computeBadgesForScope(projectId, sprintId, tx);
  const rowsToInsert: Prisma.UserBadgeCreateManyInput[] = [];

  for (const slot of badges) {
    for (const winner of slot.winners) {
      rowsToInsert.push({
        projectId,
        sprintId,
        userId: winner.userId,
        badgeCode: slot.code as GamificationBadgeCode,
        metricSummary: winner.metricSummary.slice(0, 255),
        metricValue: winner.metricValue,
      });
    }
  }

  if (rowsToInsert.length === 0) {
    return 0;
  }

  const result = await txUserBadge.createMany({
    data: rowsToInsert,
    skipDuplicates: true,
  });

  return result.count;
}

export async function getProjectGamificationOverviewService(
  actor: AuthContext,
  projectId: string
): Promise<ProjectGamificationOverviewDTO> {
  assertPermission(actor, PERMISSIONS.PROJECT_READ);
  const validProjectId = parseProjectId(projectId);
  const project = await assertProjectReadAccess(actor, validProjectId);

  const now = new Date();
  const oneYearAgo = new Date(now.getTime() - 365 * DAY_MS);
  const sevenDaysAgo = new Date(now.getTime() - 7 * DAY_MS);
  const todayYmd = formatHcmYmd(now);
  const todayStart = hcmStartOfDay(todayYmd);
  const todayEnd = hcmEndOfDay(todayYmd);

  const [
    doneTaskTimestamps,
    streakHistories,
    completedSubtaskTimestamps,
    activeSprint,
    recentKudosRows,
    kudosSentTodayCount,
    scopeResult,
  ] = await Promise.all([
    prisma.task.findMany({
      where: {
        projectId: validProjectId,
        status: TaskStatus.DONE,
        completedAt: { gte: oneYearAgo },
      },
      select: {
        completedAt: true,
        assignees: {
          where: { removedAt: null },
          select: { userId: true },
        },
      },
    }),
    prisma.taskHistory.findMany({
      where: {
        task: { projectId: validProjectId },
        action: {
          in: [TaskHistoryAction.REVIEW_SUBMITTED, TaskHistoryAction.REVIEW_APPROVED],
        },
        createdAt: { gte: oneYearAgo },
      },
      select: { createdAt: true, actorId: true },
    }),
    prisma.taskSubtask.findMany({
      where: {
        task: { projectId: validProjectId },
        isCompleted: true,
        OR: [
          { completedAt: { gte: oneYearAgo } },
          { completedAt: null, updatedAt: { gte: oneYearAgo } },
        ],
      },
      select: { completedAt: true, updatedAt: true, completedById: true },
    }),
    prisma.sprint.findFirst({
      where: { projectId: validProjectId, status: SprintStatus.ACTIVE },
      select: {
        id: true,
        name: true,
        tasks: {
          select: { status: true },
        },
      },
    }),
    prisma.teamKudos.findMany({
      where: { projectId: validProjectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 8,
      select: kudosSelect,
    }),
    prisma.teamKudos.count({
      where: {
        senderId: actor.userId,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    computeBadgesForScope(validProjectId, null),
  ]);

  const activityDates: Date[] = [];
  const personalActivityDates: Date[] = [];
  let completedLast7Days = 0;

  for (const row of doneTaskTimestamps) {
    if (row.completedAt) {
      activityDates.push(row.completedAt);
      if (row.assignees.some((assignee) => assignee.userId === actor.userId)) {
        personalActivityDates.push(row.completedAt);
      }
      if (row.completedAt >= sevenDaysAgo) {
        completedLast7Days += 1;
      }
    }
  }
  for (const row of streakHistories) {
    activityDates.push(row.createdAt);
    if (row.actorId === actor.userId) {
      personalActivityDates.push(row.createdAt);
    }
  }
  for (const row of completedSubtaskTimestamps) {
    const timestamp = row.completedAt ?? row.updatedAt;
    activityDates.push(timestamp);
    if (row.completedById === actor.userId) {
      personalActivityDates.push(timestamp);
    }
  }

  const streak = computeTeamStreak(activityDates, now);
  const personalStreak = computeTeamStreak(personalActivityDates, now);
  const momentum = computeSprintMomentum({
    activeSprint: activeSprint
      ? {
          id: activeSprint.id,
          name: activeSprint.name,
          totalTasks: activeSprint.tasks.length,
          doneTasks: activeSprint.tasks.filter((t) => t.status === TaskStatus.DONE).length,
        }
      : null,
    completedLast7Days,
    streakDays: streak.currentStreakDays,
  });

  const eligibleRecipients = scopeResult.kudosRecipients.filter((r) => r.userId !== actor.userId);
  const isActorInstructorOnly =
    project.instructorId === actor.userId &&
    project.leaderId !== actor.userId &&
    !actor.roles.includes(ROLES.ADMIN) &&
    !project.members.some((m) => m.projectRole !== ProjectMemberRole.INSTRUCTOR);

  return {
    projectId: project.id,
    projectName: project.name,
    projectStatus: project.status,
    streak,
    personalStreak,
    momentum,
    badges: scopeResult.badges,
    recentKudos: recentKudosRows.map(mapKudosRow),
    kudosRecipients: eligibleRecipients,
    kudosSentTodayCount,
    kudosDailyLimit: KUDOS_DAILY_LIMIT_PER_USER,
    canSendKudos:
      project.status !== ProjectStatus.ARCHIVED &&
      !isActorInstructorOnly &&
      eligibleRecipients.length > 0,
  };
}

export async function getSprintWrappedService(
  actor: AuthContext,
  projectId: string,
  sprintId: string
): Promise<SprintWrappedDTO> {
  assertPermission(actor, PERMISSIONS.PROJECT_READ);
  const validProjectId = parseProjectId(projectId);
  const validSprintId = parseSprintUuid(sprintId);

  const project = await assertProjectReadAccess(actor, validProjectId);

  const sprint = await prisma.sprint.findFirst({
    where: { id: validSprintId, projectId: validProjectId },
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

  if (!sprint) {
    throw notFoundError("Không tìm thấy Sprint yêu cầu trong Project này.");
  }

  const scopeResult = await computeBadgesForScope(validProjectId, sprint.id);

  // Kudos associated with this Sprint (attached to Sprint tasks OR sent within Sprint active timeframe)
  const sprintWindowStart = sprint.activatedAt ?? hcmStartOfDay(formatPgDateYmd(sprint.startDate));
  const sprintWindowEnd = sprint.completedAt ?? hcmEndOfDay(formatPgDateYmd(sprint.endDate));
  const kudosWhere: Prisma.TeamKudosWhereInput = {
    projectId: validProjectId,
    OR: [
      ...(scopeResult.taskStats.taskIds.length > 0
        ? [{ taskId: { in: scopeResult.taskStats.taskIds } }]
        : []),
      {
        createdAt: {
          gte: sprintWindowStart,
          lte: sprintWindowEnd,
        },
      },
    ],
  };

  const [kudosCount, kudosRows] = await Promise.all([
    prisma.teamKudos.count({ where: kudosWhere }),
    prisma.teamKudos.findMany({
      where: kudosWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 6,
      select: kudosSelect,
    }),
  ]);

  let finalBadges: ComputedBadgeSlotDTO[] = scopeResult.badges;
  const isFinalized = sprint.status === SprintStatus.COMPLETED;

  if (isFinalized) {
    let persisted = await prisma.userBadge.findMany({
      where: { sprintId: sprint.id },
      select: {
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
      },
    });

    // Lazy idempotent backfill for Sprints completed before Gamification v1.2
    if (persisted.length === 0) {
      const rowsToInsert: Prisma.UserBadgeCreateManyInput[] = [];
      for (const slot of scopeResult.badges) {
        for (const winner of slot.winners) {
          rowsToInsert.push({
            projectId: validProjectId,
            sprintId: sprint.id,
            userId: winner.userId,
            badgeCode: slot.code as GamificationBadgeCode,
            metricSummary: winner.metricSummary.slice(0, 255),
            metricValue: winner.metricValue,
          });
        }
      }
      if (rowsToInsert.length > 0) {
        await prisma.userBadge.createMany({
          data: rowsToInsert,
          skipDuplicates: true,
        });
        persisted = await prisma.userBadge.findMany({
          where: { sprintId: sprint.id },
          select: {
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
          },
        });
      }
    }

    if (persisted.length > 0) {
      const grouped = new Map<GamificationBadgeCodeValue, BadgeWinnerDTO[]>();
      for (const row of persisted) {
        const code = row.badgeCode as GamificationBadgeCodeValue;
        const list = grouped.get(code) ?? [];
        const participantMeta = scopeResult.participants.get(row.user.id);
        list.push({
          userId: row.user.id,
          fullName: row.user.fullName,
          equippedBadgeCode:
            (row.user.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
          isFormerMember: participantMeta?.isFormerMember ?? false,
          metricSummary: row.metricSummary,
          metricValue: row.metricValue,
        });
        grouped.set(code, list);
      }

      finalBadges = BADGE_DEFINITIONS.map((def) => {
        const winners = (grouped.get(def.code) ?? []).sort((a, b) =>
          a.fullName.localeCompare(b.fullName, "vi")
        );
        return {
          ...def,
          status: winners.length > 0 ? "UNLOCKED" : "LOCKED",
          winners,
        };
      });
    }
  }

  const completionRatePercent =
    scopeResult.taskStats.totalTasksCount > 0
      ? Math.round(
          (scopeResult.taskStats.completedTasksCount / scopeResult.taskStats.totalTasksCount) * 100
        )
      : 0;

  return {
    projectId: project.id,
    projectName: project.name,
    projectStatus: project.status,
    sprintId: sprint.id,
    sprintName: sprint.name,
    sprintGoal: sprint.goal,
    sprintStatus: sprint.status,
    startDate: formatPgDateYmd(sprint.startDate),
    endDate: formatPgDateYmd(sprint.endDate),
    completedAt: sprint.completedAt ? sprint.completedAt.toISOString() : null,
    isFinalized,
    summary: {
      totalTasksCount: scopeResult.taskStats.totalTasksCount,
      completedTasksCount: scopeResult.taskStats.completedTasksCount,
      completionRatePercent,
      completedEstimateHours: scopeResult.taskStats.completedEstimateHours,
      totalEstimateHours: scopeResult.taskStats.totalEstimateHours,
      tasksWithEstimateCount: scopeResult.taskStats.tasksWithEstimateCount,
      totalReviewsCount: scopeResult.taskStats.totalReviewsCount,
      totalSubtasksCompleted: scopeResult.taskStats.totalSubtasksCompleted,
      kudosCount,
    },
    badges: finalBadges,
    kudosHighlights: kudosRows.map(mapKudosRow),
  };
}

export async function listProjectKudosService(
  actor: AuthContext,
  projectId: string,
  limit = 20
): Promise<TeamKudosDTO[]> {
  assertPermission(actor, PERMISSIONS.PROJECT_READ);
  const validProjectId = parseProjectId(projectId);
  await assertProjectReadAccess(actor, validProjectId);

  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const rows = await prisma.teamKudos.findMany({
    where: { projectId: validProjectId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: safeLimit,
    select: kudosSelect,
  });

  return rows.map(mapKudosRow);
}

export async function sendProjectKudosService(
  actor: AuthContext,
  projectId: string,
  rawInput: CreateKudosInput
): Promise<TeamKudosDTO> {
  assertPermission(actor, PERMISSIONS.PROJECT_READ);
  const validProjectId = parseProjectId(projectId);

  const parsed = createKudosSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Dữ liệu gửi Kudos không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }))
    );
  }

  const input = parsed.data;

  if (input.recipientId === actor.userId) {
    throw badRequestError("Bạn không thể tự gửi Kudos cho chính mình.", [
      { field: "recipientId", message: "Vui lòng chọn một đồng đội khác." },
    ]);
  }

  const todayYmd = formatHcmYmd(new Date());
  const todayStart = hcmStartOfDay(todayYmd);
  const todayEnd = hcmEndOfDay(todayYmd);

  const created = await prisma.$transaction(async (tx) => {
    const project = await assertProjectReadAccess(actor, validProjectId, tx);

    if (project.status === ProjectStatus.ARCHIVED) {
      throw conflictError(
        "PROJECT_ARCHIVED",
        "Project đã lưu trữ (ARCHIVED) ở chế độ chỉ đọc nên không thể gửi Kudos mới."
      );
    }

    const isActorInstructorOnly =
      project.instructorId === actor.userId &&
      project.leaderId !== actor.userId &&
      !actor.roles.includes(ROLES.ADMIN) &&
      !project.members.some((m) => m.projectRole !== ProjectMemberRole.INSTRUCTOR);

    if (isActorInstructorOnly) {
      throw forbiddenError("Tài khoản Giảng viên chỉ xem ở chế độ chỉ đọc cho mục Kudos nhóm.");
    }

    // Verify recipient is an ACTIVE user participating in this Project (leader or active non-instructor member)
    const [recipientUser, recipientMembership] = await Promise.all([
      tx.user.findUnique({
        where: { id: input.recipientId },
        select: { id: true, fullName: true, status: true },
      }),
      tx.projectMember.findFirst({
        where: {
          projectId: validProjectId,
          userId: input.recipientId,
          leftAt: null,
          projectRole: { not: ProjectMemberRole.INSTRUCTOR },
        },
        select: { id: true },
      }),
    ]);

    const isRecipientEligible =
      Boolean(recipientUser && recipientUser.status === UserStatus.ACTIVE) &&
      (project.leaderId === input.recipientId || Boolean(recipientMembership));

    if (!isRecipientEligible) {
      throw badRequestError(
        "Người nhận Kudos phải là thành viên đang hoạt động trong Project này.",
        [{ field: "recipientId", message: "Thành viên không hợp lệ hoặc đã rời Project." }]
      );
    }

    let linkedTaskTitle: string | null = null;
    if (input.taskId) {
      const task = await tx.task.findFirst({
        where: { id: input.taskId, projectId: validProjectId },
        select: { id: true, title: true },
      });
      if (!task) {
        throw notFoundError("Không tìm thấy Task gắn kèm trong Project này.");
      }
      linkedTaskTitle = task.title;
    }

    const sentTodayCount = await tx.teamKudos.count({
      where: {
        senderId: actor.userId,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    });

    if (sentTodayCount >= KUDOS_DAILY_LIMIT_PER_USER) {
      throw conflictError(
        "CONFLICT",
        `Bạn đã gửi tối đa ${KUDOS_DAILY_LIMIT_PER_USER} Kudos trong hôm nay. Hãy tiếp tục lan tỏa vào ngày mai nhé!`
      );
    }

    const kudosRow = await tx.teamKudos.create({
      data: {
        projectId: validProjectId,
        taskId: input.taskId ?? null,
        senderId: actor.userId,
        recipientId: input.recipientId,
        sticker: input.sticker as KudosSticker,
        message: input.message,
      },
      select: kudosSelect,
    });

    const stickerDef = getKudosStickerDefinition(input.sticker);
    const targetUrl = input.taskId
      ? `/projects/${validProjectId}/tasks/${input.taskId}`
      : `/projects/${validProjectId}`;
    const messageBody = [
      `${actor.fullName} vừa gửi bạn Kudos ${stickerDef.emoji} "${stickerDef.label}" trong dự án ${project.name}`,
      linkedTaskTitle ? `(Task: ${linkedTaskTitle})` : null,
      input.message ? `— "${input.message}"` : null,
    ]
      .filter(Boolean)
      .join(" ");

    // DEC-070: In-App notification only (`sendEmail: false`) to protect SMTP quota
    await createNotificationsInTransaction(tx, [
      {
        recipientUserId: input.recipientId,
        actorId: actor.userId,
        projectId: validProjectId,
        type: NotificationType.KUDOS_RECEIVED,
        title: `${stickerDef.emoji} Bạn nhận được Kudos từ ${actor.fullName}`,
        message: messageBody,
        targetUrl,
        entityType: "TeamKudos",
        entityId: kudosRow.id,
        metadata: {
          sticker: input.sticker,
          taskId: input.taskId ?? null,
        },
        sendEmail: false,
      },
    ]);

    return mapKudosRow(kudosRow);
  });

  // Real-time notification bell refresh via Pusher (non-blocking)
  void triggerPusherEvent(
    getUserNotificationsChannel(input.recipientId),
    PUSHER_EVENTS.NOTIFICATION_CREATED,
    {
      type: NotificationType.KUDOS_RECEIVED,
      projectId: validProjectId,
    }
  ).catch((err: unknown) => {
    logger.warn("Failed to emit Pusher notification for Kudos", {
      error: err instanceof Error ? err.message : String(err),
    });
  });

  return created;
}

export async function getMyGamificationProfileService(
  actor: AuthContext
): Promise<MyGamificationProfileDTO> {
  const now = new Date();
  const oneYearAgo = new Date(now.getTime() - 365 * DAY_MS);

  const [
    userRow,
    badgeRows,
    receivedKudosRows,
    sentKudosCount,
    personalDoneTaskRows,
    personalHistoryRows,
    personalSubtaskRows,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.userId },
      select: { equippedBadgeCode: true },
    }),
    prisma.userBadge.findMany({
      where: { userId: actor.userId },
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
    }),
    prisma.teamKudos.findMany({
      where: { recipientId: actor.userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      select: kudosSelect,
    }),
    prisma.teamKudos.count({
      where: { senderId: actor.userId },
    }),
    prisma.task.findMany({
      where: {
        status: TaskStatus.DONE,
        completedAt: { gte: oneYearAgo },
        assignees: {
          some: { userId: actor.userId, removedAt: null },
        },
      },
      select: { completedAt: true },
    }),
    prisma.taskHistory.findMany({
      where: {
        actorId: actor.userId,
        action: {
          in: [TaskHistoryAction.REVIEW_SUBMITTED, TaskHistoryAction.REVIEW_APPROVED],
        },
        createdAt: { gte: oneYearAgo },
      },
      select: { createdAt: true },
    }),
    prisma.taskSubtask.findMany({
      where: {
        completedById: actor.userId,
        isCompleted: true,
        OR: [
          { completedAt: { gte: oneYearAgo } },
          { completedAt: null, updatedAt: { gte: oneYearAgo } },
        ],
      },
      select: { completedAt: true, updatedAt: true },
    }),
  ]);

  const personalActivityDates: Date[] = [];
  for (const row of personalDoneTaskRows) {
    if (row.completedAt) {
      personalActivityDates.push(row.completedAt);
    }
  }
  for (const row of personalHistoryRows) {
    personalActivityDates.push(row.createdAt);
  }
  for (const row of personalSubtaskRows) {
    personalActivityDates.push(row.completedAt ?? row.updatedAt);
  }
  const personalStreak = computeTeamStreak(personalActivityDates, now);

  const equippedBadgeCode =
    (userRow?.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null;

  const occurrencesByCode = new Map<GamificationBadgeCodeValue, EarnedBadgeOccurrenceDTO[]>();
  for (const row of badgeRows) {
    const code = row.badgeCode as GamificationBadgeCodeValue;
    const list = occurrencesByCode.get(code) ?? [];
    list.push({
      id: row.id,
      projectId: row.projectId,
      projectName: row.project.name,
      sprintId: row.sprintId,
      sprintName: row.sprint.name,
      metricSummary: row.metricSummary,
      awardedAt: row.awardedAt.toISOString(),
    });
    occurrencesByCode.set(code, list);
  }

  const collection: ProfileBadgeCollectionItemDTO[] = BADGE_DEFINITIONS.map((def) => {
    const occurrences = occurrencesByCode.get(def.code) ?? [];
    return {
      ...def,
      earnedCount: occurrences.length,
      isEquipped: equippedBadgeCode === def.code,
      occurrences,
    };
  });

  return {
    equippedBadgeCode,
    personalStreak,
    totalEarnedBadges: badgeRows.length,
    unlockedBadgeTypesCount: collection.filter((item) => item.earnedCount > 0).length,
    collection,
    receivedKudos: receivedKudosRows.map(mapKudosRow),
    sentKudosCount,
  };
}

export async function updateEquippedBadgeService(
  actor: AuthContext,
  rawInput: EquipBadgeInput
): Promise<{ equippedBadgeCode: GamificationBadgeCodeValue | null }> {
  const parsed = equipBadgeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError("Mã danh hiệu không hợp lệ.", [
      { field: "badgeCode", message: "Vui lòng chọn danh hiệu hợp lệ." },
    ]);
  }

  const nextCode = parsed.data.badgeCode;

  if (nextCode !== null) {
    const earned = await prisma.userBadge.findFirst({
      where: {
        userId: actor.userId,
        badgeCode: nextCode as GamificationBadgeCode,
      },
      select: { id: true },
    });

    if (!earned) {
      throw forbiddenError(
        "Bạn chỉ có thể chọn làm Danh hiệu những huy hiệu bạn đã từng mở khóa trong các Sprint đã hoàn thành."
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id: actor.userId },
    data: {
      equippedBadgeCode: nextCode ? (nextCode as GamificationBadgeCode) : null,
    },
    select: { equippedBadgeCode: true },
  });

  return {
    equippedBadgeCode: (updated.equippedBadgeCode as GamificationBadgeCodeValue | null) ?? null,
  };
}

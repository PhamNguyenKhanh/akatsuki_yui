import "server-only";
import {
  NotificationType,
  ProjectMemberRole,
  ProjectStatus,
  TaskHistoryAction,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { badRequestError, forbiddenError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getUserNotificationsChannel, PUSHER_EVENTS } from "@/lib/pusher-channels";
import { triggerPusherEvent } from "@/lib/pusher-server";
import { formatHcmDateVi, formatHcmYmd, isValidYmd } from "@/lib/timezone";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import { assertProjectReadAccess, parseProjectId } from "@/modules/projects/project.access";
import { upsertDailyStandupSchema } from "@/modules/standups/standup.schema";
import { formatTaskCode } from "@/modules/tasks/task-stale.service";
import { VISIBLE_TASK_WHERE } from "@/modules/tasks/visibility";
import type { AuthContext } from "@/types/auth";

export interface DailyStandupEntryDTO {
  id: string;
  userId: string;
  memberName: string;
  memberRole: ProjectMemberRole | null;
  standupDate: string;
  yesterdaySummary: string;
  todayPlan: string;
  blockers: string | null;
  hasBlocker: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StandupSuggestionsDTO {
  yesterdaySummary: string;
  todayPlan: string;
}

export interface ProjectDailyStandupViewDTO {
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
    isReadOnly: boolean;
  };
  dateYmd: string;
  todayYmd: string;
  isToday: boolean;
  canSubmit: boolean;
  entries: DailyStandupEntryDTO[];
  myEntry: DailyStandupEntryDTO | null;
  missingMembers: Array<{
    userId: string;
    fullName: string;
    projectRole: ProjectMemberRole;
  }>;
  blockerCount: number;
  suggestions: StandupSuggestionsDTO | null;
}

export interface DashboardTodayStandupDTO {
  projectId: string;
  projectName: string;
  dateYmd: string;
  checkedInCount: number;
  totalActiveMembers: number;
  blockerCount: number;
  hasMyCheckIn: boolean;
  myEntry: DailyStandupEntryDTO | null;
  entries: DailyStandupEntryDTO[];
  missingMemberNames: string[];
  suggestions: StandupSuggestionsDTO | null;
  canSubmit: boolean;
}

function toPgDateUtc(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

const HISTORY_ACTION_HINT: Partial<Record<TaskHistoryAction, string>> = {
  [TaskHistoryAction.REVIEW_SUBMITTED]: "Gửi Review",
  [TaskHistoryAction.REVIEW_APPROVED]: "Duyệt xong",
  [TaskHistoryAction.STATUS_CHANGED]: "Cập nhật trạng thái",
  [TaskHistoryAction.PROGRESS_UPDATED]: "Cập nhật tiến độ",
  [TaskHistoryAction.CREATED]: "Tạo mới",
};

export async function getStandupSuggestionsForUser(
  userId: string,
  projectId: string,
  now: Date = new Date()
): Promise<StandupSuggestionsDTO> {
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [recentHistories, completedSubtasks, activeAssignedTasks] = await Promise.all([
    prisma.taskHistory.findMany({
      where: {
        actorId: userId,
        createdAt: { gte: since24h },
        task: {
          projectId,
          ...VISIBLE_TASK_WHERE,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        action: true,
        task: {
          select: { id: true, title: true, status: true },
        },
      },
    }),
    prisma.taskSubtask.findMany({
      where: {
        completedById: userId,
        isCompleted: true,
        completedAt: { gte: since24h },
        task: {
          projectId,
          ...VISIBLE_TASK_WHERE,
        },
      },
      orderBy: { completedAt: "desc" },
      take: 15,
      select: {
        title: true,
        task: { select: { id: true, title: true } },
      },
    }),
    prisma.task.findMany({
      where: {
        projectId,
        ...VISIBLE_TASK_WHERE,
        status: { in: [TaskStatus.IN_PROGRESS, TaskStatus.TODO] },
        assignees: {
          some: { userId, removedAt: null },
        },
      },
      orderBy: [{ status: "desc" }, { deadline: "asc" }],
      take: 8,
      select: {
        id: true,
        title: true,
        status: true,
      },
    }),
  ]);

  const yesterdayLines: string[] = [];
  const seenTaskIds = new Set<string>();

  for (const h of recentHistories) {
    if (seenTaskIds.has(h.task.id)) continue;
    seenTaskIds.add(h.task.id);
    const hint = HISTORY_ACTION_HINT[h.action] ?? "Cập nhật";
    yesterdayLines.push(`- ${hint} ${formatTaskCode(h.task.id)}: ${h.task.title}`);
    if (yesterdayLines.length >= 6) break;
  }

  for (const st of completedSubtasks) {
    yesterdayLines.push(`- Hoàn thành subtask "${st.title}" (${formatTaskCode(st.task.id)})`);
    if (yesterdayLines.length >= 8) break;
  }

  const todayLines: string[] = [];
  // Prioritize IN_PROGRESS over TODO
  const sortedToday = [...activeAssignedTasks].sort((a, b) => {
    if (a.status === b.status) return 0;
    return a.status === TaskStatus.IN_PROGRESS ? -1 : 1;
  });

  for (const task of sortedToday.slice(0, 6)) {
    const prefix = task.status === TaskStatus.IN_PROGRESS ? "Tiếp tục" : "Bắt đầu";
    todayLines.push(`- ${prefix} ${formatTaskCode(task.id)}: ${task.title}`);
  }

  return {
    yesterdaySummary: yesterdayLines.join("\n"),
    todayPlan: todayLines.join("\n"),
  };
}

export async function getProjectDailyStandupsService(
  actor: AuthContext,
  rawProjectId: string,
  rawDateYmd?: string | null,
  now: Date = new Date()
): Promise<ProjectDailyStandupViewDTO> {
  assertPermission(actor, PERMISSIONS.PROJECT_READ);
  const projectId = parseProjectId(rawProjectId);
  const project = await assertProjectReadAccess(actor, projectId);

  const todayYmd = formatHcmYmd(now);
  let dateYmd = todayYmd;
  if (rawDateYmd && rawDateYmd.trim()) {
    const trimmed = rawDateYmd.trim();
    if (!isValidYmd(trimmed)) {
      throw badRequestError("Ngày check-in không hợp lệ (định dạng YYYY-MM-DD).");
    }
    dateYmd = trimmed;
  }

  const isToday = dateYmd === todayYmd;
  const isReadOnly = project.status === ProjectStatus.ARCHIVED;

  const [standupRows, activeMembers] = await Promise.all([
    prisma.dailyStandup.findMany({
      where: {
        projectId,
        standupDate: toPgDateUtc(dateYmd),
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
    }),
    prisma.projectMember.findMany({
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
    }),
  ]);

  const memberRoleMap = new Map<string, ProjectMemberRole>();
  for (const m of activeMembers) {
    memberRoleMap.set(m.userId, m.projectRole);
  }

  const entries: DailyStandupEntryDTO[] = standupRows.map((row) => ({
    id: row.id,
    userId: row.userId,
    memberName: row.user.fullName,
    memberRole: memberRoleMap.get(row.userId) ?? null,
    standupDate: dateYmd,
    yesterdaySummary: row.yesterdaySummary,
    todayPlan: row.todayPlan,
    blockers: row.blockers,
    hasBlocker: row.hasBlocker,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  const checkedInUserIds = new Set(entries.map((e) => e.userId));
  // Missing members exclude Instructor (observer) so execution team counts stay clean
  const missingMembers = activeMembers
    .filter(
      (m) =>
        m.projectRole !== ProjectMemberRole.INSTRUCTOR && !checkedInUserIds.has(m.userId)
    )
    .map((m) => ({
      userId: m.userId,
      fullName: m.user.fullName,
      projectRole: m.projectRole,
    }));

  const myEntry = entries.find((e) => e.userId === actor.userId) ?? null;
  const actorMemberRole = memberRoleMap.get(actor.userId) ?? null;
  const isInstructorOnly =
    actorMemberRole === ProjectMemberRole.INSTRUCTOR && !actor.roles.includes(ROLES.ADMIN);
  const canSubmit = isToday && !isReadOnly && !isInstructorOnly;

  const suggestions =
    canSubmit
      ? await getStandupSuggestionsForUser(actor.userId, projectId, now)
      : null;

  return {
    project: {
      id: project.id,
      name: project.name,
      status: project.status,
      isReadOnly,
    },
    dateYmd,
    todayYmd,
    isToday,
    canSubmit,
    entries,
    myEntry,
    missingMembers,
    blockerCount: entries.filter((e) => e.hasBlocker).length,
    suggestions,
  };
}

export async function getDashboardTodayStandupService(
  actor: AuthContext,
  projectId: string,
  now: Date = new Date()
): Promise<DashboardTodayStandupDTO | null> {
  try {
    const view = await getProjectDailyStandupsService(actor, projectId, undefined, now);
    const totalActiveMembers = view.entries.length + view.missingMembers.length;
    return {
      projectId: view.project.id,
      projectName: view.project.name,
      dateYmd: view.dateYmd,
      checkedInCount: view.entries.length,
      totalActiveMembers,
      blockerCount: view.blockerCount,
      hasMyCheckIn: Boolean(view.myEntry),
      myEntry: view.myEntry,
      entries: view.entries,
      missingMemberNames: view.missingMembers.map((m) => m.fullName),
      suggestions: view.suggestions,
      canSubmit: view.canSubmit,
    };
  } catch {
    return null;
  }
}

export async function upsertDailyStandupService(
  actor: AuthContext,
  rawProjectId: string,
  rawInput: unknown,
  now: Date = new Date()
): Promise<DailyStandupEntryDTO> {
  assertPermission(actor, PERMISSIONS.PROJECT_READ);
  const projectId = parseProjectId(rawProjectId);
  const project = await assertProjectReadAccess(actor, projectId);

  if (project.status === ProjectStatus.ARCHIVED) {
    throw forbiddenError("Không thể check-in trong Project đã lưu trữ (ARCHIVED).");
  }

  const membership = await prisma.projectMember.findFirst({
    where: { projectId, userId: actor.userId, leftAt: null },
    select: { projectRole: true },
  });
  if (
    membership?.projectRole === ProjectMemberRole.INSTRUCTOR &&
    !actor.roles.includes(ROLES.ADMIN)
  ) {
    throw forbiddenError("Tài khoản Giảng viên (Instructor) chỉ có quyền xem Daily Check-in.");
  }

  const parsed = upsertDailyStandupSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequestError(
      parsed.error.issues[0]?.message ?? "Dữ liệu Daily Check-in không hợp lệ.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }))
    );
  }

  const todayYmd = formatHcmYmd(now);
  const standupDate = toPgDateUtc(todayYmd);
  const normalizedBlockers = parsed.data.blockers?.trim() ? parsed.data.blockers.trim() : null;
  const hasBlocker = Boolean(normalizedBlockers);

  const existing = await prisma.dailyStandup.findUnique({
    where: {
      projectId_userId_standupDate: {
        projectId,
        userId: actor.userId,
        standupDate,
      },
    },
    select: { id: true, blockers: true, hasBlocker: true },
  });

  const shouldNotifyBlocker =
    hasBlocker && (!existing?.hasBlocker || existing.blockers !== normalizedBlockers);

  let recipientIds: string[] = [];
  if (shouldNotifyBlocker) {
    const [leaders, admins] = await Promise.all([
      prisma.projectMember.findMany({
        where: {
          projectId,
          projectRole: ProjectMemberRole.LEADER,
          leftAt: null,
          user: { status: UserStatus.ACTIVE },
        },
        select: { userId: true },
      }),
      prisma.user.findMany({
        where: {
          status: UserStatus.ACTIVE,
          userRoles: { some: { role: { name: ROLES.ADMIN } } },
        },
        select: { id: true },
      }),
    ]);

    const idSet = new Set<string>();
    for (const l of leaders) {
      if (l.userId !== actor.userId) idSet.add(l.userId);
    }
    for (const a of admins) {
      if (a.id !== actor.userId) idSet.add(a.id);
    }
    recipientIds = Array.from(idSet);
  }

  const targetUrl = `/projects/${projectId}/standup?date=${todayYmd}`;
  const dateVi = formatHcmDateVi(todayYmd);

  const { saved, createdNotifications } = await prisma.$transaction(async (tx) => {
    const savedRow = await tx.dailyStandup.upsert({
      where: {
        projectId_userId_standupDate: {
          projectId,
          userId: actor.userId,
          standupDate,
        },
      },
      create: {
        projectId,
        userId: actor.userId,
        standupDate,
        yesterdaySummary: parsed.data.yesterdaySummary,
        todayPlan: parsed.data.todayPlan,
        blockers: normalizedBlockers,
        hasBlocker,
      },
      update: {
        yesterdaySummary: parsed.data.yesterdaySummary,
        todayPlan: parsed.data.todayPlan,
        blockers: normalizedBlockers,
        hasBlocker,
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

    const notifications = [];
    if (shouldNotifyBlocker && recipientIds.length > 0 && normalizedBlockers) {
      const title = `🚨 Blocker trong Daily Check-in (${dateVi})`;
      const preview =
        normalizedBlockers.length > 140
          ? `${normalizedBlockers.slice(0, 137)}...`
          : normalizedBlockers;
      const message = `${actor.fullName} báo đang bị kẹt trong dự án ${project.name}: "${preview}"`;

      for (const recipientUserId of recipientIds) {
        const created = await tx.notification.create({
          data: {
            userId: recipientUserId,
            actorId: actor.userId,
            type: NotificationType.STANDUP_BLOCKER,
            title,
            message,
            entityType: "DailyStandup",
            entityId: savedRow.id,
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
    }

    return { saved: savedRow, createdNotifications: notifications };
  });

  if (createdNotifications.length > 0) {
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
  }

  return {
    id: saved.id,
    userId: saved.userId,
    memberName: actor.fullName,
    memberRole: membership?.projectRole ?? null,
    standupDate: todayYmd,
    yesterdaySummary: saved.yesterdaySummary,
    todayPlan: saved.todayPlan,
    blockers: saved.blockers,
    hasBlocker: saved.hasBlocker,
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
  };
}

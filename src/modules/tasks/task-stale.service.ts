import "server-only";
import { TaskPriority, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { VISIBLE_TASK_WHERE } from "@/modules/tasks/visibility";

export const STALE_THRESHOLD_48H_HOURS = 48;
export const STALE_THRESHOLD_72H_HOURS = 72;
export const NUDGE_COOLDOWN_MINUTES = 60;
export const NUDGE_COOLDOWN_MS = NUDGE_COOLDOWN_MINUTES * 60 * 1000;

export interface StaleTaskItemDTO {
  id: string;
  code: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string;
  isOverdue: boolean;
  sprintName: string | null;
  assignees: Array<{ id: string; fullName: string }>;
  lastActivityAt: string;
  staleHours: number;
  isStale72h: boolean;
  blockingCount: number;
  lastNudgedAt: string | null;
  cooldownRemainingMinutes: number;
}

export function formatTaskCode(taskId: string): string {
  return `#${taskId.slice(0, 8)}`;
}

export function computeLastActivityAt(input: {
  createdAt: Date;
  latestHistoryAt?: Date | null;
  latestCommentAt?: Date | null;
}): Date {
  let latest = input.createdAt;
  if (input.latestHistoryAt && input.latestHistoryAt.getTime() > latest.getTime()) {
    latest = input.latestHistoryAt;
  }
  if (input.latestCommentAt && input.latestCommentAt.getTime() > latest.getTime()) {
    latest = input.latestCommentAt;
  }
  return latest;
}

export function computeStaleHours(lastActivityAt: Date, now: Date = new Date()): number {
  const diffMs = Math.max(0, now.getTime() - lastActivityAt.getTime());
  return Math.floor(diffMs / (60 * 60 * 1000));
}

export function computeCooldownRemainingMinutes(
  lastNudgedAt: Date | null | undefined,
  now: Date = new Date()
): number {
  if (!lastNudgedAt) return 0;
  const elapsedMs = now.getTime() - lastNudgedAt.getTime();
  if (elapsedMs >= NUDGE_COOLDOWN_MS) return 0;
  return Math.ceil((NUDGE_COOLDOWN_MS - elapsedMs) / (60 * 1000));
}

export async function getStaleTasksForProject(
  projectId: string,
  now: Date = new Date()
): Promise<StaleTaskItemDTO[]> {
  const tasks = await prisma.task.findMany({
    where: {
      projectId,
      ...VISIBLE_TASK_WHERE,
      status: { in: [TaskStatus.IN_PROGRESS, TaskStatus.REVIEW] },
    },
    select: {
      id: true,
      projectId: true,
      title: true,
      status: true,
      priority: true,
      deadline: true,
      createdAt: true,
      lastNudgedAt: true,
      sprint: { select: { name: true } },
      assignees: {
        where: { removedAt: null },
        select: {
          user: { select: { id: true, fullName: true } },
        },
      },
      history: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
      comments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
      dependents: {
        where: {
          task: {
            ...VISIBLE_TASK_WHERE,
            status: { not: TaskStatus.DONE },
          },
        },
        select: { taskId: true },
      },
    },
  });

  const staleItems: StaleTaskItemDTO[] = [];

  for (const task of tasks) {
    const lastActivityAt = computeLastActivityAt({
      createdAt: task.createdAt,
      latestHistoryAt: task.history[0]?.createdAt ?? null,
      latestCommentAt: task.comments[0]?.createdAt ?? null,
    });
    const staleHours = computeStaleHours(lastActivityAt, now);
    if (staleHours < STALE_THRESHOLD_48H_HOURS) {
      continue;
    }

    staleItems.push({
      id: task.id,
      code: formatTaskCode(task.id),
      projectId: task.projectId,
      title: task.title,
      status: task.status,
      priority: task.priority,
      deadline: task.deadline.toISOString(),
      isOverdue: task.deadline.getTime() < now.getTime(),
      sprintName: task.sprint?.name ?? null,
      assignees: task.assignees.map((a) => ({
        id: a.user.id,
        fullName: a.user.fullName,
      })),
      lastActivityAt: lastActivityAt.toISOString(),
      staleHours,
      isStale72h: staleHours >= STALE_THRESHOLD_72H_HOURS,
      blockingCount: task.dependents.length,
      lastNudgedAt: task.lastNudgedAt ? task.lastNudgedAt.toISOString() : null,
      cooldownRemainingMinutes: computeCooldownRemainingMinutes(task.lastNudgedAt, now),
    });
  }

  staleItems.sort((a, b) => {
    if (b.staleHours !== a.staleHours) return b.staleHours - a.staleHours;
    return a.deadline.localeCompare(b.deadline);
  });

  return staleItems;
}

import { addDaysToYmd, DAY_MS, formatHcmYmd, HCM_UTC_OFFSET_MS } from "@/lib/timezone";
import {
  BADGE_DEFINITIONS,
  MOMENTUM_LEVEL_META,
  type GamificationBadgeCodeValue,
  type MomentumLevelKey,
  type MomentumLevelMeta,
} from "@/modules/gamification/gamification.constants";

export interface StreakDayPointDTO {
  ymd: string;
  dayLabel: string;
  hasActivity: boolean;
  isWeekend: boolean;
  isToday: boolean;
}

export interface TeamStreakDTO {
  currentStreakDays: number;
  longestStreakDays: number;
  activeToday: boolean;
  lastActiveDate: string | null;
  recentWeekActivity: StreakDayPointDTO[];
}

export interface SprintMomentumDTO {
  level: MomentumLevelKey;
  emoji: string;
  label: string;
  subtitle: string;
  barClass: string;
  badgeClass: string;
  progressPercent: number;
  completedLast7Days: number;
  activeSprintName: string | null;
  activeSprintId: string | null;
  activeSprintDoneTasks: number;
  activeSprintTotalTasks: number;
}

export interface BadgeWinnerDTO {
  userId: string;
  fullName: string;
  equippedBadgeCode: GamificationBadgeCodeValue | null;
  isFormerMember: boolean;
  metricSummary: string;
  metricValue: number;
}

export interface ComputedBadgeSlotDTO {
  code: GamificationBadgeCodeValue;
  emoji: string;
  name: string;
  shortTitle: string;
  description: string;
  criteriaHint: string;
  accentClass: string;
  status: "UNLOCKED" | "LOCKED";
  winners: BadgeWinnerDTO[];
}

export interface EngineParticipant {
  userId: string;
  fullName: string;
  equippedBadgeCode: GamificationBadgeCodeValue | null;
  isInstructor: boolean;
  isFormerMember: boolean;
}

export interface EngineTaskInput {
  id: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  deadline: Date;
  completedAt: Date | null;
  assigneeIds: string[];
  allHistoricalAssigneeIds: string[];
}

export interface EngineTaskHistoryInput {
  taskId: string;
  actorId: string;
  action: string;
  createdAt: Date;
}

export interface EngineTaskReviewInput {
  taskId: string;
  reviewerId: string;
  submittedById: string | null;
  decision: "APPROVED" | "REJECTED";
  reviewedAt: Date;
}

export interface EngineTaskCommentInput {
  taskId: string;
  authorId: string;
}

export interface EngineTaskSubtaskInput {
  taskId: string;
  createdById: string;
  completedById: string | null;
  isCompleted: boolean;
}

export interface ComputeFunBadgesInput {
  participants: Map<string, EngineParticipant>;
  tasks: EngineTaskInput[];
  histories: EngineTaskHistoryInput[];
  reviews: EngineTaskReviewInput[];
  comments: EngineTaskCommentInput[];
  subtasks: EngineTaskSubtaskInput[];
}

const VI_DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export function getHcmHour(date: Date): number {
  return new Date(date.getTime() + HCM_UTC_OFFSET_MS).getUTCHours();
}

export function isWeekendYmd(ymd: string): boolean {
  const dow = new Date(`${ymd}T00:00:00.000Z`).getUTCDay();
  return dow === 0 || dow === 6;
}

export function getViDayLabel(ymd: string): string {
  const dow = new Date(`${ymd}T00:00:00.000Z`).getUTCDay();
  return VI_DAY_LABELS[dow] ?? "";
}

/**
 * Computes weekend-friendly Team Streak in Asia/Ho_Chi_Minh timezone.
 * - Resting on Saturday/Sunday never breaks the streak.
 * - Activity on Saturday/Sunday adds bonus streak days.
 * - Missing a Monday–Friday weekday breaks the streak.
 */
export function computeTeamStreak(activityDates: Date[], now: Date = new Date()): TeamStreakDTO {
  const todayYmd = formatHcmYmd(now);
  const activeYmdSet = new Set<string>();

  for (const date of activityDates) {
    const ymd = formatHcmYmd(date);
    if (ymd <= todayYmd) {
      activeYmdSet.add(ymd);
    }
  }

  const activeToday = activeYmdSet.has(todayYmd);
  const sortedActiveYmds = Array.from(activeYmdSet).sort();
  const lastActiveDate =
    sortedActiveYmds.length > 0 ? sortedActiveYmds[sortedActiveYmds.length - 1]! : null;

  // Current streak: walk backward from today (if active today) or yesterday (grace window for today).
  let currentStreakDays = 0;
  if (sortedActiveYmds.length > 0) {
    const earliestYmd = sortedActiveYmds[0]!;
    let cursor = activeToday ? todayYmd : addDaysToYmd(todayYmd, -1);
    let safetyCounter = 0;

    while (cursor >= earliestYmd && safetyCounter < 730) {
      safetyCounter += 1;
      if (activeYmdSet.has(cursor)) {
        currentStreakDays += 1;
        cursor = addDaysToYmd(cursor, -1);
      } else if (isWeekendYmd(cursor)) {
        cursor = addDaysToYmd(cursor, -1);
      } else {
        break;
      }
    }
  }

  // Longest streak across the recorded activity window
  let longestStreakDays = 0;
  if (sortedActiveYmds.length > 0) {
    const earliestYmd = sortedActiveYmds[0]!;
    const latestYmd = sortedActiveYmds[sortedActiveYmds.length - 1]!;
    const totalSpanDays = Math.min(
      730,
      Math.round(
        (Date.parse(`${latestYmd}T00:00:00.000Z`) - Date.parse(`${earliestYmd}T00:00:00.000Z`)) /
          DAY_MS
      ) + 1
    );

    let running = 0;
    let cursor = earliestYmd;
    for (let i = 0; i < totalSpanDays; i += 1) {
      if (activeYmdSet.has(cursor)) {
        running += 1;
        if (running > longestStreakDays) {
          longestStreakDays = running;
        }
      } else if (!isWeekendYmd(cursor)) {
        running = 0;
      }
      cursor = addDaysToYmd(cursor, 1);
    }
  }

  // Ensure longest is never below current
  if (currentStreakDays > longestStreakDays) {
    longestStreakDays = currentStreakDays;
  }

  // Last 7 days calendar strip (oldest -> today)
  const recentWeekActivity: StreakDayPointDTO[] = [];
  for (let delta = -6; delta <= 0; delta += 1) {
    const ymd = addDaysToYmd(todayYmd, delta);
    recentWeekActivity.push({
      ymd,
      dayLabel: getViDayLabel(ymd),
      hasActivity: activeYmdSet.has(ymd),
      isWeekend: isWeekendYmd(ymd),
      isToday: delta === 0,
    });
  }

  return {
    currentStreakDays,
    longestStreakDays,
    activeToday,
    lastActiveDate,
    recentWeekActivity,
  };
}

export function computeSprintMomentum(params: {
  activeSprint: {
    id: string;
    name: string;
    totalTasks: number;
    doneTasks: number;
  } | null;
  completedLast7Days: number;
  streakDays: number;
}): SprintMomentumDTO {
  const { activeSprint, completedLast7Days, streakDays } = params;

  const progressPercent =
    activeSprint && activeSprint.totalTasks > 0
      ? Math.round((activeSprint.doneTasks / activeSprint.totalTasks) * 100)
      : Math.min(100, completedLast7Days * 20);

  let levelKey: MomentumLevelKey;
  if (activeSprint && activeSprint.totalTasks > 0 && progressPercent >= 75) {
    levelKey = "FINAL_STRETCH";
  } else if (
    completedLast7Days >= 5 ||
    (progressPercent >= 50 && completedLast7Days >= 3) ||
    streakDays >= 5
  ) {
    levelKey = "ON_FIRE";
  } else if (completedLast7Days >= 2 || progressPercent >= 25 || streakDays >= 2) {
    levelKey = "IN_FLOW";
  } else {
    levelKey = "WARMING_UP";
  }

  const meta: MomentumLevelMeta = MOMENTUM_LEVEL_META[levelKey];

  return {
    level: meta.key,
    emoji: meta.emoji,
    label: meta.label,
    subtitle: meta.subtitle,
    barClass: meta.barClass,
    badgeClass: meta.badgeClass,
    progressPercent,
    completedLast7Days,
    activeSprintName: activeSprint?.name ?? null,
    activeSprintId: activeSprint?.id ?? null,
    activeSprintDoneTasks: activeSprint?.doneTasks ?? 0,
    activeSprintTotalTasks: activeSprint?.totalTasks ?? 0,
  };
}

function formatLeadTimeVi(minutes: number): string {
  const safeMinutes = Math.max(1, Math.round(minutes));
  const days = Math.floor(safeMinutes / (60 * 24));
  const hours = Math.floor((safeMinutes % (60 * 24)) / 60);
  const mins = safeMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
  }
  return `${mins} phút`;
}

function getEffectiveAssignees(task: EngineTaskInput): string[] {
  return task.assigneeIds.length > 0 ? task.assigneeIds : task.allHistoricalAssigneeIds;
}

export function computeFunBadges(input: ComputeFunBadgesInput): ComputedBadgeSlotDTO[] {
  const { participants, tasks, histories, reviews, comments, subtasks } = input;

  const isEligible = (userId: string | null | undefined): userId is string => {
    if (!userId) return false;
    const participant = participants.get(userId);
    return Boolean(participant && !participant.isInstructor);
  };

  const taskMap = new Map(tasks.map((task) => [task.id, task]));

  const reviewsByTask = new Map<string, EngineTaskReviewInput[]>();
  for (const review of reviews) {
    const list = reviewsByTask.get(review.taskId) ?? [];
    list.push(review);
    reviewsByTask.set(review.taskId, list);
  }

  // 1. NIGHT_OWL: REVIEW_SUBMITTED or PROGRESS_UPDATED in 00:00..04:59 HCM
  const nightOwlCounts = new Map<string, number>();
  for (const entry of histories) {
    if (entry.action !== "REVIEW_SUBMITTED" && entry.action !== "PROGRESS_UPDATED") {
      continue;
    }
    if (!isEligible(entry.actorId)) continue;
    const hour = getHcmHour(entry.createdAt);
    if (hour >= 0 && hour < 5) {
      nightOwlCounts.set(entry.actorId, (nightOwlCounts.get(entry.actorId) ?? 0) + 1);
    }
  }

  // 2. SPEEDRUNNER: DONE before deadline with max lead time (minutes)
  const speedrunnerBestMinutes = new Map<string, { minutes: number; taskTitle: string }>();
  for (const task of tasks) {
    if (task.status !== "DONE" || !task.completedAt) continue;
    const diffMs = task.deadline.getTime() - task.completedAt.getTime();
    if (diffMs <= 0) continue;
    const leadMinutes = Math.max(1, Math.floor(diffMs / 60000));

    for (const userId of getEffectiveAssignees(task)) {
      if (!isEligible(userId)) continue;
      const existing = speedrunnerBestMinutes.get(userId);
      if (!existing || leadMinutes > existing.minutes) {
        speedrunnerBestMinutes.set(userId, { minutes: leadMinutes, taskTitle: task.title });
      }
    }
  }

  // 3. CLUTCH_89: REVIEW_SUBMITTED within (0..2h] before deadline on a DONE task that has an APPROVED review
  const clutchCounts = new Map<string, number>();
  const clutchTaskUserSeen = new Set<string>();
  for (const entry of histories) {
    if (entry.action !== "REVIEW_SUBMITTED") continue;
    if (!isEligible(entry.actorId)) continue;

    const task = taskMap.get(entry.taskId);
    if (!task || task.status !== "DONE") continue;

    const taskReviews = reviewsByTask.get(task.id) ?? [];
    const hasApproved = taskReviews.some((r) => r.decision === "APPROVED");
    if (!hasApproved) continue;

    const deltaMs = task.deadline.getTime() - entry.createdAt.getTime();
    if (deltaMs >= 0 && deltaMs <= TWO_HOURS_MS) {
      const dedup = `${task.id}:${entry.actorId}`;
      if (!clutchTaskUserSeen.has(dedup)) {
        clutchTaskUserSeen.add(dedup);
        clutchCounts.set(entry.actorId, (clutchCounts.get(entry.actorId) ?? 0) + 1);
      }
    }
  }

  // 4. ONE_SHOT: DONE tasks with >= 1 APPROVED review and 0 REJECTED reviews (min >= 2 tasks)
  const oneShotCounts = new Map<string, number>();
  for (const task of tasks) {
    if (task.status !== "DONE") continue;
    const taskReviews = reviewsByTask.get(task.id) ?? [];
    const hasApproved = taskReviews.some((r) => r.decision === "APPROVED");
    const hasRejected = taskReviews.some((r) => r.decision === "REJECTED");
    if (!hasApproved || hasRejected) continue;

    const creditedUsers = new Set(getEffectiveAssignees(task).filter((uid) => isEligible(uid)));
    for (const userId of creditedUsers) {
      oneShotCounts.set(userId, (oneShotCounts.get(userId) ?? 0) + 1);
    }
  }

  // 5. GATEKEEPER: Total TaskReview entries performed by reviewer
  const gatekeeperCounts = new Map<string, number>();
  for (const review of reviews) {
    if (!isEligible(review.reviewerId)) continue;
    gatekeeperCounts.set(review.reviewerId, (gatekeeperCounts.get(review.reviewerId) ?? 0) + 1);
  }

  // 6. GOLD_TEAMMATE: Co-Assigned tasks + TaskComments
  const teammateBreakdown = new Map<string, { coAssigned: number; comments: number }>();
  for (const task of tasks) {
    const distinctEligible = Array.from(
      new Set(getEffectiveAssignees(task).filter((uid) => isEligible(uid)))
    );
    if (distinctEligible.length >= 2) {
      for (const userId of distinctEligible) {
        const cur = teammateBreakdown.get(userId) ?? { coAssigned: 0, comments: 0 };
        cur.coAssigned += 1;
        teammateBreakdown.set(userId, cur);
      }
    }
  }
  for (const comment of comments) {
    if (!isEligible(comment.authorId)) continue;
    const cur = teammateBreakdown.get(comment.authorId) ?? { coAssigned: 0, comments: 0 };
    cur.comments += 1;
    teammateBreakdown.set(comment.authorId, cur);
  }
  const teammateScores = new Map<string, number>();
  for (const [userId, stats] of teammateBreakdown.entries()) {
    teammateScores.set(userId, stats.coAssigned + stats.comments);
  }

  // 7. SUBTASK_MASTER: Completed TaskSubtasks (attributed to completedById ?? createdById)
  const subtaskCounts = new Map<string, number>();
  for (const subtask of subtasks) {
    if (!subtask.isCompleted) continue;
    const actorId = subtask.completedById ?? subtask.createdById;
    if (!isEligible(actorId)) continue;
    subtaskCounts.set(actorId, (subtaskCounts.get(actorId) ?? 0) + 1);
  }

  // 8. FIREFIGHTER: DONE tasks with HIGH or CRITICAL priority
  const firefighterCounts = new Map<string, number>();
  for (const task of tasks) {
    if (task.status !== "DONE") continue;
    if (task.priority !== "CRITICAL" && task.priority !== "HIGH") continue;

    const creditedUsers = new Set(getEffectiveAssignees(task).filter((uid) => isEligible(uid)));
    for (const userId of creditedUsers) {
      firefighterCounts.set(userId, (firefighterCounts.get(userId) ?? 0) + 1);
    }
  }

  const pickWinners = (
    scoreMap: Map<string, number>,
    minThreshold: number,
    formatSummary: (userId: string, value: number) => string
  ): BadgeWinnerDTO[] => {
    let maxVal = 0;
    for (const value of scoreMap.values()) {
      if (value >= minThreshold && value > maxVal) {
        maxVal = value;
      }
    }
    if (maxVal < minThreshold) {
      return [];
    }

    const winners: BadgeWinnerDTO[] = [];
    for (const [userId, value] of scoreMap.entries()) {
      if (value === maxVal) {
        const participant = participants.get(userId);
        if (!participant) continue;
        winners.push({
          userId: participant.userId,
          fullName: participant.fullName,
          equippedBadgeCode: participant.equippedBadgeCode,
          isFormerMember: participant.isFormerMember,
          metricSummary: formatSummary(userId, value),
          metricValue: value,
        });
      }
    }

    return winners.sort((a, b) => a.fullName.localeCompare(b.fullName, "vi"));
  };

  const speedrunnerScoreMap = new Map<string, number>(
    Array.from(speedrunnerBestMinutes.entries()).map(([uid, info]) => [uid, info.minutes])
  );

  const winnersByCode: Record<GamificationBadgeCodeValue, BadgeWinnerDTO[]> = {
    NIGHT_OWL: pickWinners(nightOwlCounts, 1, (_uid, val) => `${val} hoạt động khung 00:00–05:00`),
    SPEEDRUNNER: pickWinners(
      speedrunnerScoreMap,
      1,
      (_uid, val) => `Hoàn thành sớm ${formatLeadTimeVi(val)} trước hạn`
    ),
    CLUTCH_89: pickWinners(
      clutchCounts,
      1,
      (_uid, val) => `${val} Task submit sát nút ≤ 2h vẫn được Approve`
    ),
    ONE_SHOT: pickWinners(
      oneShotCounts,
      2,
      (_uid, val) => `${val} Task được Approve ngay lần đầu (0 Reject)`
    ),
    GATEKEEPER: pickWinners(gatekeeperCounts, 1, (_uid, val) => `${val} lượt Review cho cả nhóm`),
    GOLD_TEAMMATE: pickWinners(teammateScores, 1, (uid) => {
      const stats = teammateBreakdown.get(uid) ?? { coAssigned: 0, comments: 0 };
      const parts: string[] = [];
      if (stats.coAssigned > 0) parts.push(`${stats.coAssigned} Task làm chung`);
      if (stats.comments > 0) parts.push(`${stats.comments} bình luận hỗ trợ`);
      return parts.join(" & ");
    }),
    SUBTASK_MASTER: pickWinners(
      subtaskCounts,
      1,
      (_uid, val) => `Hoàn thành ${val} đầu việc con (Subtask)`
    ),
    FIREFIGHTER: pickWinners(
      firefighterCounts,
      1,
      (_uid, val) => `Chốt gọn ${val} Task mức HIGH/CRITICAL`
    ),
  };

  return BADGE_DEFINITIONS.map((def) => {
    const winners = winnersByCode[def.code] ?? [];
    return {
      ...def,
      status: winners.length > 0 ? "UNLOCKED" : "LOCKED",
      winners,
    };
  });
}

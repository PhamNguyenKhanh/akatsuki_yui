import { describe, expect, it } from "vitest";
import {
  computeFunBadges,
  computeSprintMomentum,
  computeTeamStreak,
  getHcmHour,
  type EngineParticipant,
} from "@/modules/gamification/gamification.engine";

describe("gamification.engine — computeTeamStreak (Asia/Ho_Chi_Minh)", () => {
  it("preserves streak over an idle weekend and adds bonus days when working on weekends", () => {
    // Reference: Monday 2026-12-14 14:00 HCM (07:00 UTC)
    const now = new Date("2026-12-14T07:00:00.000Z");

    // Active Thu 10, Fri 11, idle Sat 12 & Sun 13, active Mon 14
    const datesWithIdleWeekend = [
      new Date("2026-12-10T03:00:00.000Z"), // Thu HCM
      new Date("2026-12-11T08:00:00.000Z"), // Fri HCM
      new Date("2026-12-14T02:00:00.000Z"), // Mon HCM
    ];
    const idleWeekendStreak = computeTeamStreak(datesWithIdleWeekend, now);
    expect(idleWeekendStreak.currentStreakDays).toBe(3);
    expect(idleWeekendStreak.longestStreakDays).toBe(3);
    expect(idleWeekendStreak.activeToday).toBe(true);
    expect(idleWeekendStreak.recentWeekActivity).toHaveLength(7);

    // Working on Saturday 12 adds +1 bonus streak day
    const datesWithWeekendWork = [
      ...datesWithIdleWeekend,
      new Date("2026-12-12T04:00:00.000Z"), // Sat HCM
    ];
    const bonusStreak = computeTeamStreak(datesWithWeekendWork, now);
    expect(bonusStreak.currentStreakDays).toBe(4);
    expect(bonusStreak.longestStreakDays).toBe(4);
  });

  it("keeps streak alive during today's grace window when yesterday was active, and breaks on missed weekday", () => {
    // Reference: Wednesday 2026-12-09 10:00 HCM (03:00 UTC), no activity yet today
    const now = new Date("2026-12-09T03:00:00.000Z");

    const aliveDates = [
      new Date("2026-12-07T04:00:00.000Z"), // Mon HCM
      new Date("2026-12-08T05:00:00.000Z"), // Tue HCM
    ];
    const alive = computeTeamStreak(aliveDates, now);
    expect(alive.activeToday).toBe(false);
    expect(alive.currentStreakDays).toBe(2);

    // Missed Tuesday (weekday) -> current streak resets to 0, longest remains 1
    const brokenDates = [new Date("2026-12-07T04:00:00.000Z")];
    const broken = computeTeamStreak(brokenDates, now);
    expect(broken.currentStreakDays).toBe(0);
    expect(broken.longestStreakDays).toBe(1);
  });

  it("correctly evaluates HCM midnight boundary (UTC+7)", () => {
    // 2026-12-09T17:30:00Z is 2026-12-10 00:30 HCM
    const lateUtc = new Date("2026-12-09T17:30:00.000Z");
    expect(getHcmHour(lateUtc)).toBe(0);

    const morningUtc = new Date("2026-12-09T22:00:00.000Z"); // 05:00 HCM
    expect(getHcmHour(morningUtc)).toBe(5);
  });
});

describe("gamification.engine — computeSprintMomentum", () => {
  it("maps progress and weekly completions to the 4 expected momentum levels", () => {
    expect(
      computeSprintMomentum({
        activeSprint: { id: "s1", name: "Sprint 1", totalTasks: 10, doneTasks: 0 },
        completedLast7Days: 0,
        streakDays: 0,
      }).level
    ).toBe("WARMING_UP");

    expect(
      computeSprintMomentum({
        activeSprint: { id: "s1", name: "Sprint 1", totalTasks: 10, doneTasks: 3 },
        completedLast7Days: 2,
        streakDays: 2,
      }).level
    ).toBe("IN_FLOW");

    expect(
      computeSprintMomentum({
        activeSprint: { id: "s1", name: "Sprint 1", totalTasks: 10, doneTasks: 6 },
        completedLast7Days: 5,
        streakDays: 4,
      }).level
    ).toBe("ON_FIRE");

    expect(
      computeSprintMomentum({
        activeSprint: { id: "s1", name: "Sprint 1", totalTasks: 8, doneTasks: 6 },
        completedLast7Days: 4,
        streakDays: 3,
      }).level
    ).toBe("FINAL_STRETCH");
  });
});

describe("gamification.engine — computeFunBadges", () => {
  function makeParticipants(): Map<string, EngineParticipant> {
    return new Map([
      [
        "u-an",
        {
          userId: "u-an",
          fullName: "An Nguyễn",
          equippedBadgeCode: "NIGHT_OWL",
          isInstructor: false,
          isFormerMember: false,
        },
      ],
      [
        "u-binh",
        {
          userId: "u-binh",
          fullName: "Bình Trần",
          equippedBadgeCode: null,
          isInstructor: false,
          isFormerMember: false,
        },
      ],
      [
        "u-chi",
        {
          userId: "u-chi",
          fullName: "Chi Lê",
          equippedBadgeCode: null,
          isInstructor: false,
          isFormerMember: true,
        },
      ],
      [
        "u-gv",
        {
          userId: "u-gv",
          fullName: "GV Hướng Dẫn",
          equippedBadgeCode: null,
          isInstructor: true,
          isFormerMember: false,
        },
      ],
    ]);
  }

  it("computes all 8 badges accurately, awards ties to all co-winners, enforces thresholds, and excludes instructors", () => {
    const participants = makeParticipants();

    const deadlineT1 = new Date("2026-12-10T10:00:00.000Z"); // 17:00 HCM
    const deadlineT2 = new Date("2026-12-11T10:00:00.000Z");
    const deadlineT3 = new Date("2026-12-12T10:00:00.000Z");

    const badges = computeFunBadges({
      participants,
      tasks: [
        {
          id: "t1",
          title: "Fix auth",
          status: "DONE",
          priority: "CRITICAL",
          deadline: deadlineT1,
          // Finished 10 hours before deadline -> Speedrunner
          completedAt: new Date(deadlineT1.getTime() - 10 * 3600 * 1000),
          assigneeIds: ["u-an"],
          allHistoricalAssigneeIds: ["u-an"],
        },
        {
          id: "t2",
          title: "Build dashboard",
          status: "DONE",
          priority: "HIGH",
          deadline: deadlineT2,
          // Finished 30 min before deadline
          completedAt: new Date(deadlineT2.getTime() - 30 * 60 * 1000),
          assigneeIds: ["u-an", "u-binh"], // Co-assigned!
          allHistoricalAssigneeIds: ["u-an", "u-binh"],
        },
        {
          id: "t3",
          title: "Polish UI",
          status: "DONE",
          priority: "MEDIUM",
          deadline: deadlineT3,
          completedAt: new Date(deadlineT3.getTime() + 60 * 60 * 1000), // Late -> not speedrunner
          assigneeIds: ["u-binh"],
          allHistoricalAssigneeIds: ["u-binh"],
        },
      ],
      histories: [
        // Instructor acting at 01:00 HCM -> MUST BE EXCLUDED
        {
          taskId: "t1",
          actorId: "u-gv",
          action: "PROGRESS_UPDATED",
          createdAt: new Date("2026-12-09T18:00:00.000Z"), // 01:00 HCM
        },
        {
          taskId: "t1",
          actorId: "u-gv",
          action: "REVIEW_SUBMITTED",
          createdAt: new Date("2026-12-09T19:00:00.000Z"), // 02:00 HCM
        },
        // An & Chi tie at 1 night activity each (02:30 HCM and 04:00 HCM)
        {
          taskId: "t1",
          actorId: "u-an",
          action: "PROGRESS_UPDATED",
          createdAt: new Date("2026-12-09T19:30:00.000Z"), // 02:30 HCM
        },
        {
          taskId: "t2",
          actorId: "u-chi",
          action: "REVIEW_SUBMITTED",
          createdAt: new Date("2026-12-09T21:00:00.000Z"), // 04:00 HCM
        },
        // 05:00 HCM -> NOT night owl
        {
          taskId: "t2",
          actorId: "u-binh",
          action: "PROGRESS_UPDATED",
          createdAt: new Date("2026-12-09T22:00:00.000Z"), // 05:00 HCM
        },
        // Clutch 89: Bình submits t2 45 minutes before deadline and t2 is APPROVED
        {
          taskId: "t2",
          actorId: "u-binh",
          action: "REVIEW_SUBMITTED",
          createdAt: new Date(deadlineT2.getTime() - 45 * 60 * 1000),
        },
      ],
      reviews: [
        // t1 approved on first try (0 rejects)
        {
          taskId: "t1",
          reviewerId: "u-binh",
          submittedById: "u-an",
          decision: "APPROVED",
          reviewedAt: new Date(deadlineT1.getTime() - 10 * 3600 * 1000),
        },
        // t2 approved on first try (0 rejects) -> An now has 2 one-shot tasks! Bình only has 1.
        {
          taskId: "t2",
          reviewerId: "u-binh",
          submittedById: "u-binh",
          decision: "APPROVED",
          reviewedAt: new Date(deadlineT2.getTime() - 30 * 60 * 1000),
        },
        // t3 rejected once then approved -> NOT one-shot
        {
          taskId: "t3",
          reviewerId: "u-an",
          submittedById: "u-binh",
          decision: "REJECTED",
          reviewedAt: new Date(deadlineT3.getTime() - 10 * 60 * 1000),
        },
        {
          taskId: "t3",
          reviewerId: "u-gv", // Instructor review excluded from GATEKEEPER
          submittedById: "u-binh",
          decision: "APPROVED",
          reviewedAt: new Date(deadlineT3.getTime() + 60 * 60 * 1000),
        },
      ],
      comments: [
        { taskId: "t1", authorId: "u-binh" },
        { taskId: "t2", authorId: "u-binh" },
      ],
      subtasks: [
        // Legacy completed subtask (completedById = null -> falls back to createdById u-chi)
        { taskId: "t1", createdById: "u-chi", completedById: null, isCompleted: true },
        { taskId: "t2", createdById: "u-an", completedById: "u-chi", isCompleted: true },
        // Incomplete subtask -> ignored
        { taskId: "t2", createdById: "u-an", completedById: null, isCompleted: false },
      ],
    });

    const byCode = Object.fromEntries(badges.map((b) => [b.code, b]));

    // NIGHT_OWL: tie between An & Chi, Instructor excluded
    expect(byCode.NIGHT_OWL?.status).toBe("UNLOCKED");
    expect(byCode.NIGHT_OWL?.winners.map((w) => w.userId)).toEqual(["u-an", "u-chi"]);
    expect(byCode.NIGHT_OWL?.winners.find((w) => w.userId === "u-chi")?.isFormerMember).toBe(true);

    // SPEEDRUNNER: An (10 hours early on t1)
    expect(byCode.SPEEDRUNNER?.winners.map((w) => w.userId)).toEqual(["u-an"]);

    // CLUTCH_89: Bình (submitted 45m before deadline on t2)
    expect(byCode.CLUTCH_89?.winners.map((w) => w.userId)).toEqual(["u-binh"]);

    // ONE_SHOT: An (2 tasks with 0 rejects: t1 & t2)
    expect(byCode.ONE_SHOT?.winners.map((w) => w.userId)).toEqual(["u-an"]);

    // GATEKEEPER: Bình (2 reviews, Instructor excluded)
    expect(byCode.GATEKEEPER?.winners.map((w) => w.userId)).toEqual(["u-binh"]);

    // GOLD_TEAMMATE: Bình (1 co-assigned + 2 comments = 3 > An's 1)
    expect(byCode.GOLD_TEAMMATE?.winners.map((w) => w.userId)).toEqual(["u-binh"]);

    // SUBTASK_MASTER: Chi (2 completed subtasks: 1 legacy fallback + 1 explicit completedById)
    expect(byCode.SUBTASK_MASTER?.winners.map((w) => w.userId)).toEqual(["u-chi"]);

    // FIREFIGHTER: An (2 tasks: t1 CRITICAL + t2 HIGH > Bình's 1 HIGH)
    expect(byCode.FIREFIGHTER?.winners.map((w) => w.userId)).toEqual(["u-an"]);
  });

  it("keeps badges LOCKED when thresholds are not met (e.g., ONE_SHOT with only 1 task)", () => {
    const participants = makeParticipants();
    const badges = computeFunBadges({
      participants,
      tasks: [
        {
          id: "t1",
          title: "Single task",
          status: "DONE",
          priority: "LOW",
          deadline: new Date("2026-12-10T10:00:00.000Z"),
          completedAt: new Date("2026-12-10T12:00:00.000Z"), // after deadline
          assigneeIds: ["u-an"],
          allHistoricalAssigneeIds: ["u-an"],
        },
      ],
      histories: [],
      reviews: [
        {
          taskId: "t1",
          reviewerId: "u-binh",
          submittedById: "u-an",
          decision: "APPROVED",
          reviewedAt: new Date("2026-12-10T12:00:00.000Z"),
        },
      ],
      comments: [],
      subtasks: [],
    });

    const byCode = Object.fromEntries(badges.map((b) => [b.code, b]));
    expect(byCode.ONE_SHOT?.status).toBe("LOCKED");
    expect(byCode.ONE_SHOT?.winners).toEqual([]);
    expect(byCode.NIGHT_OWL?.status).toBe("LOCKED");
    expect(byCode.SPEEDRUNNER?.status).toBe("LOCKED");
    expect(byCode.FIREFIGHTER?.status).toBe("LOCKED");
    expect(byCode.GATEKEEPER?.status).toBe("UNLOCKED");
  });
});

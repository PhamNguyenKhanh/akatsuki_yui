import { randomUUID } from "node:crypto";
import {
  NotificationType,
  ProjectMemberRole,
  TaskPriority,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { registerAccount } from "@/modules/auth/auth.service";
import { ROLES } from "@/modules/authorization/constants";
import { loadTrustedAuthContext } from "@/modules/authorization/policy.service";
import {
  getMyGamificationProfileService,
  getProjectGamificationOverviewService,
  getSprintWrappedService,
  sendProjectKudosService,
  updateEquippedBadgeService,
} from "@/modules/gamification/gamification.service";
import { addProjectMemberService } from "@/modules/project-members/member.service";
import {
  activateProjectService,
  archiveProjectService,
  createProjectService,
} from "@/modules/projects/project.service";
import { completeSprintService } from "@/modules/sprints/sprint-completion.service";
import { activateSprintService, createSprintService } from "@/modules/sprints/sprint.service";
import { assignTasksToSprintService } from "@/modules/sprints/sprint-planning.service";
import { syncTaskAssigneesService } from "@/modules/tasks/task-assignment.service";
import {
  createTaskSubtaskService,
  toggleTaskSubtaskService,
} from "@/modules/tasks/task-subtask.service";
import {
  approveTaskReviewService,
  submitTaskForReviewService,
  updateTaskStatusService,
} from "@/modules/tasks/task-workflow.service";
import { createTaskService } from "@/modules/tasks/task.service";
import { updateAccountStatusService } from "@/modules/users/user.service";
import type { AuthContext } from "@/types/auth";

const runTag = randomUUID().slice(0, 8);
const createdUserIds: string[] = [];
const createdProjectIds: string[] = [];

async function createActiveUserWithRole(
  adminCtx: AuthContext,
  prefix: string,
  roleName: string
): Promise<AuthContext> {
  const email = `gamification.${prefix}.${runTag}@test.local`;
  const reg = await registerAccount({
    fullName: `${prefix} Gamify ${runTag}`,
    email,
    password: "Password@123",
    confirmPassword: "Password@123",
  });
  createdUserIds.push(reg.id);

  await updateAccountStatusService(adminCtx, reg.id, { action: "APPROVE" });

  if (roleName !== ROLES.MEMBER) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
    await prisma.userRole.deleteMany({ where: { userId: reg.id } });
    await prisma.userRole.create({
      data: { userId: reg.id, roleId: role.id },
    });
  }

  return loadTrustedAuthContext(reg.id);
}

describe("Gamification v1.2 — PostgreSQL Integration", () => {
  let adminCtx: AuthContext;
  let leaderCtx: AuthContext;
  let memberCtx: AuthContext;
  let projectId: string;
  let sprintId: string;
  let taskId1: string;
  let taskId2: string;

  beforeAll(async () => {
    const adminUser = await prisma.user.findFirstOrThrow({
      where: {
        status: UserStatus.ACTIVE,
        userRoles: { some: { role: { name: ROLES.ADMIN } } },
      },
      select: { id: true },
    });
    adminCtx = await loadTrustedAuthContext(adminUser.id);
    leaderCtx = await createActiveUserWithRole(adminCtx, "leader", ROLES.LEADER);
    memberCtx = await createActiveUserWithRole(adminCtx, "member", ROLES.MEMBER);

    const project = await createProjectService(adminCtx, {
      name: `Gamification Project ${runTag}`,
      description: "Integration test project for gamification",
      startDate: new Date("2026-12-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T00:00:00.000Z"),
      leaderId: leaderCtx.userId,
    });
    projectId = project.id;
    createdProjectIds.push(projectId);

    await activateProjectService(adminCtx, projectId);
    await addProjectMemberService(leaderCtx, projectId, {
      userId: memberCtx.userId,
      projectRole: ProjectMemberRole.MEMBER,
    });

    const createdSprint = await createSprintService(leaderCtx, projectId, {
      name: `Sprint Gamify ${runTag}`,
      goal: "Verify badges, streak, wrapped and kudos",
      startDate: "2026-12-01",
      endDate: "2026-12-20",
    });
    sprintId = createdSprint.sprint.id;
    await activateSprintService(leaderCtx, sprintId);

    const futureDeadline = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

    const t1 = await createTaskService(leaderCtx, projectId, {
      title: `Critical Fix ${runTag}`,
      priority: TaskPriority.CRITICAL,
      deadline: futureDeadline,
      estimateHours: 4,
    });
    taskId1 = t1.id;

    const t2 = await createTaskService(leaderCtx, projectId, {
      title: `High Feature ${runTag}`,
      priority: TaskPriority.HIGH,
      deadline: futureDeadline,
      estimateHours: 6,
    });
    taskId2 = t2.id;

    await assignTasksToSprintService(leaderCtx, sprintId, { taskIds: [taskId1, taskId2] });
    await syncTaskAssigneesService(leaderCtx, taskId1, { assigneeIds: [memberCtx.userId] });
    await syncTaskAssigneesService(leaderCtx, taskId2, { assigneeIds: [memberCtx.userId] });

    // Create & complete a subtask to verify completedById / completedAt tracking
    const subtask = await createTaskSubtaskService(memberCtx, taskId1, {
      title: "Verify migration SQL",
    });
    await toggleTaskSubtaskService(memberCtx, taskId1, subtask.id, true);

    const dbSubtask = await prisma.taskSubtask.findUniqueOrThrow({ where: { id: subtask.id } });
    expect(dbSubtask.isCompleted).toBe(true);
    expect(dbSubtask.completedById).toBe(memberCtx.userId);
    expect(dbSubtask.completedAt).toBeInstanceOf(Date);

    // Move both tasks through IN_PROGRESS -> REVIEW -> DONE (One-Shot x2 + Firefighter + Speedrunner)
    for (const tid of [taskId1, taskId2]) {
      await updateTaskStatusService(memberCtx, tid, TaskStatus.IN_PROGRESS);
      await submitTaskForReviewService(memberCtx, tid, { note: "Ready for review" });
      await approveTaskReviewService(leaderCtx, tid, { reason: "LGTM!" });
    }
  });

  afterAll(async () => {
    for (const pid of createdProjectIds) {
      await prisma.teamKudos.deleteMany({ where: { projectId: pid } });
      await prisma.userBadge.deleteMany({ where: { projectId: pid } });
      await prisma.notification.deleteMany({ where: { projectId: pid } });
      await prisma.project.deleteMany({ where: { id: pid } });
    }
    if (createdUserIds.length > 0) {
      await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it("computes live Team Streak, Momentum, and Project Badges", async () => {
    const overview = await getProjectGamificationOverviewService(memberCtx, projectId);
    expect(overview.streak.currentStreakDays).toBeGreaterThanOrEqual(1);
    expect(overview.streak.activeToday).toBe(true);
    expect(overview.momentum.activeSprintDoneTasks).toBe(2);
    expect(overview.momentum.activeSprintTotalTasks).toBe(2);
    expect(overview.momentum.level).toBe("FINAL_STRETCH");

    const oneShot = overview.badges.find((b) => b.code === "ONE_SHOT");
    expect(oneShot?.status).toBe("UNLOCKED");
    expect(oneShot?.winners.map((w) => w.userId)).toContain(memberCtx.userId);

    const gatekeeper = overview.badges.find((b) => b.code === "GATEKEEPER");
    expect(gatekeeper?.winners.map((w) => w.userId)).toContain(leaderCtx.userId);
  });

  it("persists permanent UserBadge rows on Sprint completion and allows equipping earned Title only", async () => {
    await completeSprintService(leaderCtx, sprintId, {
      note: "All done!",
      taskDispositions: [],
    });

    const persistedBadges = await prisma.userBadge.findMany({ where: { sprintId } });
    expect(persistedBadges.length).toBeGreaterThan(0);

    const memberBadgeCodes = persistedBadges
      .filter((b) => b.userId === memberCtx.userId)
      .map((b) => b.badgeCode);
    expect(memberBadgeCodes).toContain("ONE_SHOT");
    expect(memberBadgeCodes).toContain("FIREFIGHTER");
    expect(memberBadgeCodes).toContain("SUBTASK_MASTER");

    const wrapped = await getSprintWrappedService(memberCtx, projectId, sprintId);
    expect(wrapped.isFinalized).toBe(true);
    expect(wrapped.summary.completedTasksCount).toBe(2);
    expect(wrapped.summary.completedEstimateHours).toBe(10);
    expect(wrapped.summary.tasksWithEstimateCount).toBe(2);

    // Equip an earned badge -> succeeds and reflects in loadTrustedAuthContext
    const equipped = await updateEquippedBadgeService(memberCtx, { badgeCode: "ONE_SHOT" });
    expect(equipped.equippedBadgeCode).toBe("ONE_SHOT");

    const refreshedAuth = await loadTrustedAuthContext(memberCtx.userId);
    expect(refreshedAuth.equippedBadgeCode).toBe("ONE_SHOT");

    // Equip an unearned badge (GATEKEEPER belongs to leader, not member) -> rejected
    await expect(
      updateEquippedBadgeService(memberCtx, { badgeCode: "GATEKEEPER" })
    ).rejects.toThrow();

    // Profile gamification summary reflects earned badges & equipped status
    const profile = await getMyGamificationProfileService(memberCtx);
    expect(profile.equippedBadgeCode).toBe("ONE_SHOT");
    expect(profile.totalEarnedBadges).toBeGreaterThanOrEqual(3);
  });

  it("sends Kudos with In-App notification only (zero SMTP deliveries), rejects self-kudos, enforces 5/day limit, and blocks ARCHIVED projects", async () => {
    // Reject self-kudos
    await expect(
      sendProjectKudosService(memberCtx, projectId, {
        recipientId: memberCtx.userId,
        sticker: "THANK_YOU",
        message: "Self five",
      })
    ).rejects.toThrow();

    // Send 5 valid Kudos (max daily limit)
    const firstKudos = await sendProjectKudosService(memberCtx, projectId, {
      recipientId: leaderCtx.userId,
      taskId: taskId1,
      sticker: "GREAT_REVIEW",
      message: "Review siêu nhanh và kỹ!",
    });
    expect(firstKudos.sticker).toBe("GREAT_REVIEW");
    expect(firstKudos.taskId).toBe(taskId1);

    // Verify In-App notification created with ZERO NotificationDelivery email rows (DEC-070)
    const kudosNotif = await prisma.notification.findFirst({
      where: {
        userId: leaderCtx.userId,
        type: NotificationType.KUDOS_RECEIVED,
        entityId: firstKudos.id,
      },
      include: { deliveries: true },
    });
    expect(kudosNotif).not.toBeNull();
    expect(kudosNotif?.deliveries).toHaveLength(0);

    for (let i = 0; i < 4; i += 1) {
      await sendProjectKudosService(memberCtx, projectId, {
        recipientId: leaderCtx.userId,
        sticker: "THANK_YOU",
        message: `Thanks #${i + 2}`,
      });
    }

    // 6th Kudos on the same day -> rejected by daily anti-spam cap
    await expect(
      sendProjectKudosService(memberCtx, projectId, {
        recipientId: leaderCtx.userId,
        sticker: "BUG_HERO",
        message: "One too many",
      })
    ).rejects.toThrow();

    // Archive project -> leader cannot send new Kudos on ARCHIVED project (DEC-053)
    await archiveProjectService(adminCtx, projectId);
    await expect(
      sendProjectKudosService(leaderCtx, projectId, {
        recipientId: memberCtx.userId,
        sticker: "TEAM_SUPPORT",
        message: "After archive",
      })
    ).rejects.toThrow();
  });
});

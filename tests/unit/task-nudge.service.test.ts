import { ProjectMemberRole, ProjectStatus, TaskStatus, UserStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import type { AuthContext } from "@/types/auth";

const { prismaMock, triggerPusherEventMock, assertProjectReadAccessMock } = vi.hoisted(() => ({
  prismaMock: {
    task: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    projectMember: {
      findMany: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
  triggerPusherEventMock: vi.fn(),
  assertProjectReadAccessMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/pusher-server", () => ({
  triggerPusherEvent: triggerPusherEventMock,
}));

vi.mock("@/modules/authorization/project-access", () => ({
  assertProjectReadAccess: assertProjectReadAccessMock,
}));

import { nudgeTaskService } from "@/modules/tasks/task-nudge.service";
import {
  computeCooldownRemainingMinutes,
  computeLastActivityAt,
  computeStaleHours,
  NUDGE_COOLDOWN_MINUTES,
} from "@/modules/tasks/task-stale.service";

const TASK_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const ACTOR_ID = "33333333-3333-4333-8333-333333333333";
const ASSIGNEE_A_ID = "44444444-4444-4444-8444-444444444444";
const LEADER_ID = "55555555-5555-4555-8555-555555555555";
const ADMIN_ID = "66666666-6666-4666-8666-666666666666";

const memberActor: AuthContext = {
  userId: ACTOR_ID,
  email: "member@example.com",
  fullName: "Member One",
  status: UserStatus.ACTIVE,
  roles: [ROLES.MEMBER],
  permissions: [PERMISSIONS.TASK_READ],
};

describe("Stale Task Radar helpers", () => {
  it("computes lastActivityAt from latest history/comment and ignores future updatedAt changes", () => {
    const createdAt = new Date("2026-12-25T00:00:00Z");
    const latestHistoryAt = new Date("2026-12-28T10:00:00Z");
    const latestCommentAt = new Date("2026-12-29T08:00:00Z");

    expect(
      computeLastActivityAt({ createdAt, latestHistoryAt, latestCommentAt }).toISOString()
    ).toBe(latestCommentAt.toISOString());

    const now = new Date("2026-12-31T10:00:00Z");
    expect(computeStaleHours(latestCommentAt, now)).toBe(50);
  });

  it("computes remaining 60-minute cooldown accurately", () => {
    const now = new Date("2026-12-31T12:00:00Z");
    expect(computeCooldownRemainingMinutes(null, now)).toBe(0);
    expect(computeCooldownRemainingMinutes(new Date("2026-12-31T10:59:00Z"), now)).toBe(0);
    expect(computeCooldownRemainingMinutes(new Date("2026-12-31T11:25:00Z"), now)).toBe(25);
  });
});

describe("nudgeTaskService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertProjectReadAccessMock.mockResolvedValue({ id: PROJECT_ID });
    triggerPusherEventMock.mockResolvedValue(true);
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => unknown) => callback(prismaMock)
    );
  });

  it("notifies active assignees (excluding actor) via in-app notification + Pusher when task is IN_PROGRESS", async () => {
    const now = new Date("2026-12-31T12:00:00Z");
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Implement Inventory",
      status: TaskStatus.IN_PROGRESS,
      isHidden: false,
      lastNudgedAt: null,
      project: { id: PROJECT_ID, name: "Đồ án", status: ProjectStatus.ACTIVE },
      assignees: [
        { userId: ACTOR_ID, user: { status: UserStatus.ACTIVE } },
        { userId: ASSIGNEE_A_ID, user: { status: UserStatus.ACTIVE } },
      ],
    });
    prismaMock.task.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.notification.create.mockResolvedValue({
      id: "notif-1",
      userId: ASSIGNEE_A_ID,
      title: "👋 Nhắc nhẹ tiến độ Task #11111111",
      message: "Member One vừa nhắc nhẹ...",
      targetUrl: `/projects/${PROJECT_ID}/tasks/${TASK_ID}`,
    });

    const result = await nudgeTaskService(memberActor, TASK_ID, now);

    expect(result).toEqual({
      taskId: TASK_ID,
      nudgedCount: 1,
      lastNudgedAt: now.toISOString(),
      cooldownMinutes: NUDGE_COOLDOWN_MINUTES,
    });
    expect(prismaMock.notification.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: ASSIGNEE_A_ID,
          type: "TASK_NUDGE",
        }),
      })
    );
    expect(triggerPusherEventMock).toHaveBeenCalledTimes(1);
  });

  it("notifies project leaders and workspace admins (deduplicated, excluding actor) when task is REVIEW", async () => {
    const now = new Date("2026-12-31T12:00:00Z");
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Review Combat System",
      status: TaskStatus.REVIEW,
      isHidden: false,
      lastNudgedAt: null,
      project: { id: PROJECT_ID, name: "Đồ án", status: ProjectStatus.ACTIVE },
      assignees: [],
    });
    prismaMock.projectMember.findMany.mockResolvedValue([
      { userId: LEADER_ID, role: ProjectMemberRole.LEADER },
    ]);
    prismaMock.user.findMany.mockResolvedValue([{ id: ADMIN_ID }, { id: LEADER_ID }]);
    prismaMock.task.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.notification.create.mockImplementation(
      async ({ data }: { data: { userId: string } }) => ({
        id: `notif-${data.userId}`,
        userId: data.userId,
        title: "👋 Nhắc duyệt Task",
        message: "msg",
        targetUrl: `/projects/${PROJECT_ID}/tasks/${TASK_ID}`,
      })
    );

    const result = await nudgeTaskService(memberActor, TASK_ID, now);

    expect(result.nudgedCount).toBe(2);
    expect(prismaMock.notification.create).toHaveBeenCalledTimes(2);
    expect(triggerPusherEventMock).toHaveBeenCalledTimes(2);
  });

  it("enforces 60-minute cooldown when another nudge already occurred recently", async () => {
    const now = new Date("2026-12-31T12:00:00Z");
    const recentNudge = new Date("2026-12-31T11:40:00Z");
    prismaMock.task.findUnique
      .mockResolvedValueOnce({
        id: TASK_ID,
        projectId: PROJECT_ID,
        title: "Stuck Task",
        status: TaskStatus.IN_PROGRESS,
        isHidden: false,
        lastNudgedAt: recentNudge,
        project: { id: PROJECT_ID, name: "Đồ án", status: ProjectStatus.ACTIVE },
        assignees: [{ userId: ASSIGNEE_A_ID, user: { status: UserStatus.ACTIVE } }],
      })
      .mockResolvedValueOnce({ lastNudgedAt: recentNudge });
    prismaMock.task.updateMany.mockResolvedValue({ count: 0 });

    await expect(nudgeTaskService(memberActor, TASK_ID, now)).rejects.toThrow(
      /Vui lòng thử lại sau 40 phút/
    );
    expect(prismaMock.notification.create).not.toHaveBeenCalled();
    expect(triggerPusherEventMock).not.toHaveBeenCalled();
  });

  it("rejects nudging tasks in ARCHIVED projects or TODO/DONE status", async () => {
    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Archived Task",
      status: TaskStatus.IN_PROGRESS,
      isHidden: false,
      lastNudgedAt: null,
      project: { id: PROJECT_ID, name: "Old", status: ProjectStatus.ARCHIVED },
      assignees: [{ userId: ASSIGNEE_A_ID, user: { status: UserStatus.ACTIVE } }],
    });
    await expect(nudgeTaskService(memberActor, TASK_ID)).rejects.toThrow(/ARCHIVED/);

    prismaMock.task.findUnique.mockResolvedValueOnce({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Done Task",
      status: TaskStatus.DONE,
      isHidden: false,
      lastNudgedAt: null,
      project: { id: PROJECT_ID, name: "Active", status: ProjectStatus.ACTIVE },
      assignees: [{ userId: ASSIGNEE_A_ID, user: { status: UserStatus.ACTIVE } }],
    });
    await expect(nudgeTaskService(memberActor, TASK_ID)).rejects.toThrow(/In Progress.*Review/);
  });
});

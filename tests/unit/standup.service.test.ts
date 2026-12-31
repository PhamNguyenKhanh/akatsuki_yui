import {
  ProjectMemberRole,
  ProjectStatus,
  TaskHistoryAction,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatDailyStandupZaloSummary } from "@/lib/zalo-summary";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import type { AuthContext } from "@/types/auth";

const { prismaMock, triggerPusherEventMock, assertProjectReadAccessMock } = vi.hoisted(() => ({
  prismaMock: {
    taskHistory: { findMany: vi.fn() },
    taskSubtask: { findMany: vi.fn() },
    task: { findMany: vi.fn() },
    projectMember: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findMany: vi.fn() },
    dailyStandup: { findUnique: vi.fn(), upsert: vi.fn() },
    notification: { create: vi.fn() },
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

vi.mock("@/modules/authorization/project-access", async () => {
  const actual = await vi.importActual<typeof import("@/modules/authorization/project-access")>(
    "@/modules/authorization/project-access"
  );
  return {
    ...actual,
    assertProjectReadAccess: assertProjectReadAccessMock,
  };
});

import {
  getStandupSuggestionsForUser,
  upsertDailyStandupService,
} from "@/modules/standups/standup.service";

const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const MEMBER_ID = "33333333-3333-4333-8333-333333333333";
const LEADER_ID = "44444444-4444-4444-8444-444444444444";
const ADMIN_ID = "55555555-5555-4555-8555-555555555555";

const memberActor: AuthContext = {
  userId: MEMBER_ID,
  email: "member@example.com",
  fullName: "Nguyễn Văn A",
  status: UserStatus.ACTIVE,
  roles: [ROLES.MEMBER],
  permissions: [PERMISSIONS.PROJECT_READ],
};

describe("Daily Standup Service & Zalo Formatter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertProjectReadAccessMock.mockResolvedValue({
      id: PROJECT_ID,
      name: "Đồ án tốt nghiệp",
      status: ProjectStatus.ACTIVE,
    });
    triggerPusherEventMock.mockResolvedValue(true);
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => unknown) => callback(prismaMock)
    );
  });

  it("builds 24h auto-suggestions from TaskHistory, completed subtasks, and active assigned tasks", async () => {
    prismaMock.taskHistory.findMany.mockResolvedValue([
      {
        action: TaskHistoryAction.REVIEW_SUBMITTED,
        task: {
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          title: "Inventory API",
          status: TaskStatus.REVIEW,
        },
      },
    ]);
    prismaMock.taskSubtask.findMany.mockResolvedValue([
      {
        title: "Viết unit test",
        task: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "Inventory API" },
      },
    ]);
    prismaMock.task.findMany.mockResolvedValue([
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        title: "Combat UI",
        status: TaskStatus.IN_PROGRESS,
      },
      { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", title: "Audio FX", status: TaskStatus.TODO },
    ]);

    const suggestions = await getStandupSuggestionsForUser(MEMBER_ID, PROJECT_ID);

    expect(suggestions.yesterdaySummary).toContain("Gửi Review #aaaaaaaa: Inventory API");
    expect(suggestions.yesterdaySummary).toContain('Hoàn thành subtask "Viết unit test"');
    expect(suggestions.todayPlan).toContain("Tiếp tục #bbbbbbbb: Combat UI");
    expect(suggestions.todayPlan).toContain("Bắt đầu #cccccccc: Audio FX");
  });

  it("upserts today standup and dispatches realtime Pusher notifications to Leader & Admin when blocker is reported", async () => {
    const now = new Date("2026-12-31T08:00:00Z");
    prismaMock.projectMember.findFirst.mockResolvedValue({
      projectRole: ProjectMemberRole.MEMBER,
    });
    prismaMock.dailyStandup.findUnique.mockResolvedValue(null);
    prismaMock.projectMember.findMany.mockResolvedValue([{ userId: LEADER_ID }]);
    prismaMock.user.findMany.mockResolvedValue([{ id: ADMIN_ID }]);
    prismaMock.dailyStandup.upsert.mockResolvedValue({
      id: "standup-1",
      userId: MEMBER_ID,
      yesterdaySummary: "- Xong API",
      todayPlan: "- Làm UI",
      blockers: "Đang kẹt lỗi CORS ở staging",
      hasBlocker: true,
      createdAt: now,
      updatedAt: now,
    });
    prismaMock.notification.create.mockImplementation(
      async ({
        data,
      }: {
        data: { userId: string; title: string; message: string; targetUrl: string };
      }) => ({
        id: `notif-${data.userId}`,
        userId: data.userId,
        title: data.title,
        message: data.message,
        targetUrl: data.targetUrl,
      })
    );

    const saved = await upsertDailyStandupService(
      memberActor,
      PROJECT_ID,
      {
        yesterdaySummary: "- Xong API",
        todayPlan: "- Làm UI",
        blockers: "Đang kẹt lỗi CORS ở staging",
      },
      now
    );

    expect(saved.hasBlocker).toBe(true);
    expect(prismaMock.notification.create).toHaveBeenCalledTimes(2);
    expect(triggerPusherEventMock).toHaveBeenCalledTimes(2);
  });

  it("does not send blocker notifications when blockers field is empty", async () => {
    const now = new Date("2026-12-31T08:00:00Z");
    prismaMock.projectMember.findFirst.mockResolvedValue({
      projectRole: ProjectMemberRole.MEMBER,
    });
    prismaMock.dailyStandup.findUnique.mockResolvedValue(null);
    prismaMock.dailyStandup.upsert.mockResolvedValue({
      id: "standup-2",
      userId: MEMBER_ID,
      yesterdaySummary: "- Xong API",
      todayPlan: "- Làm UI",
      blockers: null,
      hasBlocker: false,
      createdAt: now,
      updatedAt: now,
    });

    const saved = await upsertDailyStandupService(
      memberActor,
      PROJECT_ID,
      {
        yesterdaySummary: "- Xong API",
        todayPlan: "- Làm UI",
        blockers: "   ",
      },
      now
    );

    expect(saved.hasBlocker).toBe(false);
    expect(prismaMock.notification.create).not.toHaveBeenCalled();
    expect(triggerPusherEventMock).not.toHaveBeenCalled();
  });

  it("formats Zalo daily standup summary with blocker highlights and missing members", () => {
    const text = formatDailyStandupZaloSummary({
      projectName: "Đồ án tốt nghiệp",
      dateLabel: "31/12/2026",
      entries: [
        {
          memberName: "Nguyễn Văn A",
          yesterdaySummary: "- Xong API",
          todayPlan: "- Làm UI",
          blockers: "Kẹt CORS",
          hasBlocker: true,
        },
      ],
      missingMemberNames: ["Trần Văn B"],
      standupUrl: "https://akatsuki-yui.vercel.app/projects/123/standup",
    });

    expect(text).toContain("DAILY CHECK-IN — Đồ án tốt nghiệp (31/12/2026)");
    expect(text).toContain("1/2 thành viên");
    expect(text).toContain("🚨 Nguyễn Văn A (ĐANG BỊ KẸT)");
    expect(text).toContain("🚧 Block: Kẹt CORS");
    expect(text).toContain("⏳ Chưa check-in: Trần Văn B");
  });
});

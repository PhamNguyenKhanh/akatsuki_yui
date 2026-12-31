import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationType, UserStatus } from "@prisma/client";
import { ROLES } from "@/modules/authorization/constants";
import type { AuthContext } from "@/types/auth";

vi.mock("server-only", () => ({}));

const { prismaMock, pusherTriggerMock } = vi.hoisted(() => {
  const txMock = {
    user: {
      update: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
    },
    activityLog: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
    },
    notification: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  txMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => unknown) => fn(txMock));

  return {
    prismaMock: txMock,
    pusherTriggerMock: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/pusher-server", () => ({
  getPusherServer: () => ({ trigger: pusherTriggerMock }),
}));

import {
  getAdminPresenceOverviewService,
  listAdminPresenceNotificationsService,
  MAX_PRESENCE_RECORDS_PER_USER,
  pingUserPresenceService,
  PRESENCE_ACTIVITY_ACTION,
  PRESENCE_COOLDOWN_MS,
} from "@/modules/presence/presence.service";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";

function makeActor(role: (typeof ROLES)[keyof typeof ROLES]): AuthContext {
  return {
    userId: role === ROLES.ADMIN ? ADMIN_ID : MEMBER_ID,
    email: `${role.toLowerCase()}@akatsuki.dev`,
    fullName: role === ROLES.ADMIN ? "Admin Khánh" : "Nguyễn Văn A",
    status: UserStatus.ACTIVE,
    roles: [role],
    permissions: [],
  };
}

describe("presence.service", () => {
  const fixedNow = new Date("2026-12-31T09:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    pusherTriggerMock.mockResolvedValue(undefined);
    prismaMock.user.update.mockResolvedValue({ id: MEMBER_ID, lastOnlineNotifiedAt: fixedNow });
    prismaMock.activityLog.findMany.mockResolvedValue([]);
    prismaMock.activityLog.create.mockResolvedValue({ id: "act-new" });
    prismaMock.notification.findMany.mockResolvedValue([]);
    prismaMock.notification.create.mockResolvedValue({ id: "notif-new" });
  });

  it("updates lastSeenAt silently for ADMIN without notifying anyone", async () => {
    const result = await pingUserPresenceService(
      makeActor(ROLES.ADMIN),
      { path: "/dashboard" },
      fixedNow
    );

    expect(result.notified).toBe(false);
    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ADMIN_ID },
        data: { lastSeenAt: fixedNow, lastActivePath: "/dashboard" },
      })
    );
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(pusherTriggerMock).not.toHaveBeenCalled();
  });

  it("does NOT notify when non-ADMIN is still within the 10-minute cooldown", async () => {
    const lastNotified = new Date(fixedNow.getTime() - 3 * 60 * 1000);
    prismaMock.user.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.user.update.mockResolvedValue({ lastOnlineNotifiedAt: lastNotified });

    const result = await pingUserPresenceService(
      makeActor(ROLES.MEMBER),
      { path: "/projects" },
      fixedNow
    );

    expect(result.notified).toBe(false);
    expect(result.cooldownEndsAt).toBe(
      new Date(lastNotified.getTime() + PRESENCE_COOLDOWN_MS).toISOString()
    );
    expect(prismaMock.notification.create).not.toHaveBeenCalled();
    expect(prismaMock.activityLog.create).not.toHaveBeenCalled();
    expect(pusherTriggerMock).not.toHaveBeenCalled();
  });

  it("notifies ADMIN and overwrites oldest records beyond the 5-item cap per user", async () => {
    prismaMock.user.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.user.findMany.mockResolvedValue([{ id: ADMIN_ID }]);
    prismaMock.activityLog.findMany.mockResolvedValue([{ id: "old-act-1" }]);
    prismaMock.notification.findMany.mockResolvedValue([{ id: "old-notif-1" }]);

    const result = await pingUserPresenceService(
      makeActor(ROLES.MEMBER),
      { path: "/projects/p1/tasks" },
      fixedNow
    );

    expect(result.notified).toBe(true);
    expect(prismaMock.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: MEMBER_ID, action: PRESENCE_ACTIVITY_ACTION },
        skip: MAX_PRESENCE_RECORDS_PER_USER - 1,
      })
    );
    expect(prismaMock.activityLog.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["old-act-1"] } },
    });
    expect(prismaMock.activityLog.create).toHaveBeenCalledTimes(1);

    expect(prismaMock.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: ADMIN_ID,
          actorId: MEMBER_ID,
          type: NotificationType.USER_ONLINE,
        },
        skip: MAX_PRESENCE_RECORDS_PER_USER - 1,
      })
    );
    expect(prismaMock.notification.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["old-notif-1"] } },
    });
    expect(prismaMock.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: ADMIN_ID,
          actorId: MEMBER_ID,
          type: NotificationType.USER_ONLINE,
          targetUrl: `/admin/presence?userId=${MEMBER_ID}`,
        }),
      })
    );
    expect(pusherTriggerMock).toHaveBeenCalledTimes(1);
  });

  it("forbids non-ADMIN from reading presence notifications or overview", async () => {
    await expect(
      listAdminPresenceNotificationsService(makeActor(ROLES.MEMBER))
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });

    await expect(getAdminPresenceOverviewService(makeActor(ROLES.LEADER))).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });
  });
});

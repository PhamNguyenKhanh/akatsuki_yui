import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProjectStatus,
  SprintStatus,
  TaskHistoryAction,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { ROLES } from "@/modules/authorization/constants";
import { canActorIncludeHidden, isTaskEffectivelyHidden } from "@/modules/tasks/visibility";
import type { AuthContext } from "@/types/auth";

vi.mock("server-only", () => ({}));

const { prismaMock, taskHistoryRepoMock } = vi.hoisted(() => {
  const txMock = {
    $executeRaw: vi.fn(),
    task: {
      findUnique: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    sprint: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    taskDependency: {
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  txMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => unknown) => fn(txMock));

  return {
    prismaMock: txMock,
    taskHistoryRepoMock: {
      appendTaskHistory: vi.fn(),
    },
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/modules/tasks/task-history.repository", () => ({
  taskHistoryRepository: taskHistoryRepoMock,
}));

import {
  hideSprintService,
  unhideSprintService,
} from "@/modules/sprints/sprint-visibility.service";
import { hideTaskService, unhideTaskService } from "@/modules/tasks/task-visibility.service";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const TASK_ID = "22222222-2222-4222-8222-222222222222";
const SPRINT_ID = "33333333-3333-4333-8333-333333333333";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";
const LEADER_ID = "55555555-5555-4555-8555-555555555555";

function makeActor(role: (typeof ROLES)[keyof typeof ROLES]): AuthContext {
  return {
    userId: role === ROLES.ADMIN ? ADMIN_ID : LEADER_ID,
    email: `${role.toLowerCase()}@akatsuki.dev`,
    fullName: role,
    status: UserStatus.ACTIVE,
    roles: [role],
    permissions: [],
  };
}

describe("visibility helpers", () => {
  it("computes effective hidden state from task or parent sprint", () => {
    expect(isTaskEffectivelyHidden({ isHidden: false, sprint: null })).toBe(false);
    expect(isTaskEffectivelyHidden({ isHidden: true, sprint: null })).toBe(true);
    expect(isTaskEffectivelyHidden({ isHidden: false, sprint: { isHidden: true } })).toBe(true);
    expect(isTaskEffectivelyHidden({ isHidden: false, sprint: { isHidden: false } })).toBe(false);
  });

  it("allows includeHidden only for ADMIN", () => {
    expect(canActorIncludeHidden(makeActor(ROLES.ADMIN), true)).toBe(true);
    expect(canActorIncludeHidden(makeActor(ROLES.ADMIN), false)).toBe(false);
    expect(canActorIncludeHidden(makeActor(ROLES.LEADER), true)).toBe(false);
    expect(canActorIncludeHidden(makeActor(ROLES.MEMBER), true)).toBe(false);
  });
});

describe("hideTaskService & unhideTaskService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$executeRaw.mockResolvedValue(1);
    prismaMock.taskDependency.findMany.mockResolvedValue([]);
    prismaMock.task.update.mockResolvedValue({ id: TASK_ID });
    prismaMock.auditLog.create.mockResolvedValue({ id: "audit-1" });
    taskHistoryRepoMock.appendTaskHistory.mockResolvedValue({ id: "hist-1" });
  });

  it("rejects non-ADMIN actors", async () => {
    await expect(hideTaskService(makeActor(ROLES.LEADER), TASK_ID)).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });
  });

  it("blocks hiding IN_PROGRESS or REVIEW tasks", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Đang làm",
      status: TaskStatus.IN_PROGRESS,
      isHidden: false,
      project: { status: ProjectStatus.ACTIVE },
    });

    await expect(hideTaskService(makeActor(ROLES.ADMIN), TASK_ID)).rejects.toMatchObject({
      code: "CONFLICT",
      statusCode: 409,
    });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
  });

  it("blocks hiding a TODO task when a visible task depends on it", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Task tiền điều kiện",
      status: TaskStatus.TODO,
      isHidden: false,
      project: { status: ProjectStatus.ACTIVE },
    });
    prismaMock.taskDependency.findMany.mockResolvedValue([
      { task: { id: "66666666-6666-4666-8666-666666666666", title: "Task B" } },
    ]);

    await expect(hideTaskService(makeActor(ROLES.ADMIN), TASK_ID)).rejects.toMatchObject({
      code: "CONFLICT",
      statusCode: 409,
    });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
  });

  it("hides a DONE task and records TaskHistory + AuditLog", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Task đã xong",
      status: TaskStatus.DONE,
      isHidden: false,
      project: { status: ProjectStatus.ACTIVE },
    });

    const result = await hideTaskService(makeActor(ROLES.ADMIN), TASK_ID);

    expect(result).toEqual({ taskId: TASK_ID, projectId: PROJECT_ID, isHidden: true });
    expect(prismaMock.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: TASK_ID },
        data: expect.objectContaining({ isHidden: true, hiddenById: ADMIN_ID }),
      })
    );
    expect(taskHistoryRepoMock.appendTaskHistory).toHaveBeenCalledWith(
      expect.objectContaining({ action: TaskHistoryAction.HIDDEN }),
      prismaMock
    );
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "TASK_HIDDEN", entityId: TASK_ID }),
      })
    );
  });

  it("unhides a hidden task and records TaskHistory + AuditLog", async () => {
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_ID,
      projectId: PROJECT_ID,
      title: "Task đã ẩn",
      status: TaskStatus.TODO,
      isHidden: true,
      hiddenAt: new Date("2026-12-20T00:00:00.000Z"),
      project: { status: ProjectStatus.ACTIVE },
    });

    const result = await unhideTaskService(makeActor(ROLES.ADMIN), TASK_ID);

    expect(result).toEqual({ taskId: TASK_ID, projectId: PROJECT_ID, isHidden: false });
    expect(taskHistoryRepoMock.appendTaskHistory).toHaveBeenCalledWith(
      expect.objectContaining({ action: TaskHistoryAction.UNHIDDEN }),
      prismaMock
    );
  });
});

describe("hideSprintService & unhideSprintService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$executeRaw.mockResolvedValue(1);
    prismaMock.taskDependency.findMany.mockResolvedValue([]);
    prismaMock.task.count.mockResolvedValue(8);
    prismaMock.sprint.update.mockResolvedValue({ id: SPRINT_ID });
    prismaMock.auditLog.create.mockResolvedValue({ id: "audit-2" });
  });

  it("blocks non-ADMIN from hiding a sprint", async () => {
    await expect(hideSprintService(makeActor(ROLES.LEADER), SPRINT_ID)).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });
  });

  it("blocks hiding an ACTIVE sprint", async () => {
    prismaMock.sprint.findUnique.mockResolvedValue({
      id: SPRINT_ID,
      projectId: PROJECT_ID,
      name: "Sprint 1",
      status: SprintStatus.ACTIVE,
      isHidden: false,
      project: { status: ProjectStatus.ACTIVE },
    });

    await expect(hideSprintService(makeActor(ROLES.ADMIN), SPRINT_ID)).rejects.toMatchObject({
      code: "CONFLICT",
      statusCode: 409,
    });
    expect(prismaMock.sprint.update).not.toHaveBeenCalled();
  });

  it("hides a COMPLETED sprint and records affectedTaskCount + AuditLog", async () => {
    prismaMock.sprint.findUnique.mockResolvedValue({
      id: SPRINT_ID,
      projectId: PROJECT_ID,
      name: "Sprint 1",
      status: SprintStatus.COMPLETED,
      isHidden: false,
      project: { status: ProjectStatus.ACTIVE },
    });

    const result = await hideSprintService(makeActor(ROLES.ADMIN), SPRINT_ID);

    expect(result).toEqual({
      sprintId: SPRINT_ID,
      projectId: PROJECT_ID,
      isHidden: true,
      affectedTaskCount: 8,
    });
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "SPRINT_HIDDEN", entityId: SPRINT_ID }),
      })
    );
  });

  it("unhides a hidden sprint", async () => {
    prismaMock.sprint.findUnique.mockResolvedValue({
      id: SPRINT_ID,
      projectId: PROJECT_ID,
      name: "Sprint 1",
      status: SprintStatus.COMPLETED,
      isHidden: true,
      hiddenAt: new Date("2026-12-20T00:00:00.000Z"),
      project: { status: ProjectStatus.ACTIVE },
    });

    const result = await unhideSprintService(makeActor(ROLES.ADMIN), SPRINT_ID);

    expect(result).toEqual({
      sprintId: SPRINT_ID,
      projectId: PROJECT_ID,
      isHidden: false,
    });
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "SPRINT_UNHIDDEN", entityId: SPRINT_ID }),
      })
    );
  });
});

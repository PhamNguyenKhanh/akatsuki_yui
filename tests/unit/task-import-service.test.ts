import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProjectStatus,
  SprintStatus,
  TaskHistoryAction,
  TaskPriority,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { AppError } from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import type { AuthContext } from "@/types/auth";

vi.mock("server-only", () => ({}));

const { prismaMock, taskHistoryRepoMock } = vi.hoisted(() => {
  const txMock = {
    $executeRaw: vi.fn(),
    project: {
      findUnique: vi.fn(),
    },
    sprint: {
      findUnique: vi.fn(),
    },
    task: {
      create: vi.fn(),
    },
    taskSubtask: {
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  txMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => unknown) => fn(txMock));

  return {
    prismaMock: txMock,
    taskHistoryRepoMock: {
      appendManyTaskHistories: vi.fn(),
    },
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/modules/tasks/task-history.repository", () => ({
  taskHistoryRepository: taskHistoryRepoMock,
}));

import { bulkImportTasksService } from "@/modules/tasks/task-import.service";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const SPRINT_ID = "22222222-2222-4222-8222-222222222222";
const LEADER_ID = "33333333-3333-4333-8333-333333333333";
const MEMBER_ID = "44444444-4444-4444-8444-444444444444";

function makeActor(overrides: Partial<AuthContext> = {}): AuthContext {
  return {
    userId: LEADER_ID,
    email: "leader@akatsuki.dev",
    fullName: "Project Leader",
    status: UserStatus.ACTIVE,
    roles: [ROLES.LEADER],
    permissions: [PERMISSIONS.TASK_CREATE, PERMISSIONS.SPRINT_MANAGE],
    ...overrides,
  };
}

const SAMPLE_TASKS = [
  {
    title: "Thiết kế schema Bulk Import",
    description: "Đồng bộ với createTaskSchema",
    priority: TaskPriority.HIGH,
    deadline: "2026-12-20",
    estimateHours: 3,
    subtasks: ["Viết Zod schema", "Viết parser Markdown"],
  },
  {
    title: "Tạo modal giao diện Import",
    priority: TaskPriority.MEDIUM,
    deadline: "2026-12-22",
    subtasks: [],
  },
];

describe("bulkImportTasksService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$executeRaw.mockResolvedValue(1);
    prismaMock.project.findUnique.mockResolvedValue({
      id: PROJECT_ID,
      name: "Akatsuki Yui",
      status: ProjectStatus.ACTIVE,
      leaderId: LEADER_ID,
    });
    let seq = 0;
    prismaMock.task.create.mockImplementation(async () => {
      seq += 1;
      return { id: `task-created-${seq}` };
    });
    prismaMock.taskSubtask.createMany.mockResolvedValue({ count: 2 });
    taskHistoryRepoMock.appendManyTaskHistories.mockResolvedValue({ count: 2 });
  });

  it("blocks MEMBER / INSTRUCTOR without task.create permission", async () => {
    const memberActor = makeActor({
      userId: MEMBER_ID,
      roles: [ROLES.MEMBER],
      permissions: [PERMISSIONS.TASK_READ],
    });

    await expect(
      bulkImportTasksService(memberActor, PROJECT_ID, { tasks: SAMPLE_TASKS })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("blocks sprintId when actor lacks sprint.manage permission", async () => {
    const actorWithoutSprintManage = makeActor({
      permissions: [PERMISSIONS.TASK_CREATE],
    });

    await expect(
      bulkImportTasksService(actorWithoutSprintManage, PROJECT_ID, {
        tasks: SAMPLE_TASKS,
        sprintId: SPRINT_ID,
      })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("blocks importing into an ARCHIVED project", async () => {
    prismaMock.project.findUnique.mockResolvedValue({
      id: PROJECT_ID,
      name: "Archived Project",
      status: ProjectStatus.ARCHIVED,
      leaderId: LEADER_ID,
    });

    await expect(
      bulkImportTasksService(makeActor(), PROJECT_ID, { tasks: SAMPLE_TASKS })
    ).rejects.toBeInstanceOf(AppError);

    expect(prismaMock.task.create).not.toHaveBeenCalled();
  });

  it("blocks importing into a COMPLETED sprint", async () => {
    prismaMock.sprint.findUnique.mockResolvedValue({
      id: SPRINT_ID,
      projectId: PROJECT_ID,
      name: "Sprint 1",
      status: SprintStatus.COMPLETED,
    });

    await expect(
      bulkImportTasksService(makeActor(), PROJECT_ID, {
        tasks: SAMPLE_TASKS,
        sprintId: SPRINT_ID,
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      statusCode: 409,
    });

    expect(prismaMock.task.create).not.toHaveBeenCalled();
  });

  it("creates tasks, subtasks, and CREATED history in Backlog within a single transaction", async () => {
    const result = await bulkImportTasksService(makeActor(), PROJECT_ID, {
      tasks: SAMPLE_TASKS,
    });

    expect(result).toEqual({
      createdCount: 2,
      taskIds: ["task-created-1", "task-created-2"],
    });

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.task.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.task.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: PROJECT_ID,
          sprintId: null,
          createdById: LEADER_ID,
          title: "Thiết kế schema Bulk Import",
          status: TaskStatus.TODO,
          priority: TaskPriority.HIGH,
        }),
      })
    );

    expect(prismaMock.taskSubtask.createMany).toHaveBeenCalledWith({
      data: [
        {
          taskId: "task-created-1",
          createdById: LEADER_ID,
          title: "Viết Zod schema",
          isCompleted: false,
          sortOrder: 0,
        },
        {
          taskId: "task-created-1",
          createdById: LEADER_ID,
          title: "Viết parser Markdown",
          isCompleted: false,
          sortOrder: 1,
        },
      ],
    });

    expect(taskHistoryRepoMock.appendManyTaskHistories).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          taskId: "task-created-1",
          action: TaskHistoryAction.CREATED,
          metadata: expect.objectContaining({ source: "bulk_import" }),
        }),
        expect.objectContaining({
          taskId: "task-created-2",
          action: TaskHistoryAction.CREATED,
          metadata: expect.objectContaining({ source: "bulk_import" }),
        }),
      ]),
      prismaMock
    );
  });

  it("assigns tasks to an ACTIVE sprint and logs both CREATED and SPRINT_ASSIGNED history", async () => {
    prismaMock.sprint.findUnique.mockResolvedValue({
      id: SPRINT_ID,
      projectId: PROJECT_ID,
      name: "Sprint 6",
      status: SprintStatus.ACTIVE,
    });

    const result = await bulkImportTasksService(makeActor(), PROJECT_ID, {
      tasks: [SAMPLE_TASKS[0]],
      sprintId: SPRINT_ID,
    });

    expect(result.createdCount).toBe(1);
    expect(prismaMock.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sprintId: SPRINT_ID,
        }),
      })
    );

    const historyCall = taskHistoryRepoMock.appendManyTaskHistories.mock.calls[0]?.[0];
    expect(historyCall).toHaveLength(2);
    expect(historyCall[0]).toMatchObject({
      action: TaskHistoryAction.CREATED,
      metadata: expect.objectContaining({ source: "bulk_import" }),
    });
    expect(historyCall[1]).toMatchObject({
      action: TaskHistoryAction.SPRINT_ASSIGNED,
      oldValue: { sprintId: null },
      newValue: { sprintId: SPRINT_ID, sprintName: "Sprint 6" },
      metadata: expect.objectContaining({
        source: "bulk_import",
        sprintStatus: SprintStatus.ACTIVE,
      }),
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectStatus, TaskHistoryAction, TaskStatus, UserStatus } from "@prisma/client";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import type { AuthContext } from "@/types/auth";

vi.mock("server-only", () => ({}));

const { prismaMock, taskRepoMock, taskHistoryRepoMock } = vi.hoisted(() => {
  const txMock = {
    $executeRaw: vi.fn(),
    project: {
      findUnique: vi.fn(),
    },
    task: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    taskDependency: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  txMock.$transaction.mockImplementation(async (fn: (tx: typeof txMock) => unknown) => fn(txMock));

  return {
    prismaMock: txMock,
    taskRepoMock: {
      getProjectDependencyEdges: vi.fn(),
      listTaskDependencies: vi.fn(),
    },
    taskHistoryRepoMock: {
      appendManyTaskHistories: vi.fn(),
    },
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/modules/tasks/task.repository", () => ({
  taskRepository: taskRepoMock,
}));

vi.mock("@/modules/tasks/task-history.repository", () => ({
  taskHistoryRepository: taskHistoryRepoMock,
}));

import { syncTaskDependenciesService } from "@/modules/tasks/task-dependency.service";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const LEADER_ID = "22222222-2222-4222-8222-222222222222";
const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TASK_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const TASK_D = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function makeLeader(): AuthContext {
  return {
    userId: LEADER_ID,
    email: "leader@akatsuki.dev",
    fullName: "Leader",
    status: UserStatus.ACTIVE,
    roles: [ROLES.LEADER],
    permissions: [PERMISSIONS.TASK_UPDATE],
  };
}

describe("syncTaskDependenciesService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$executeRaw.mockResolvedValue(1);
    prismaMock.task.findUnique.mockResolvedValue({
      id: TASK_A,
      projectId: PROJECT_ID,
      status: TaskStatus.IN_PROGRESS,
      project: {
        id: PROJECT_ID,
        name: "Akatsuki Yui",
        status: ProjectStatus.ACTIVE,
        leaderId: LEADER_ID,
      },
    });
    prismaMock.project.findUnique.mockResolvedValue({
      id: PROJECT_ID,
      name: "Akatsuki Yui",
      status: ProjectStatus.ACTIVE,
      leaderId: LEADER_ID,
    });
    prismaMock.task.update.mockResolvedValue({ id: TASK_A });
    taskRepoMock.listTaskDependencies.mockResolvedValue([]);
    taskHistoryRepoMock.appendManyTaskHistories.mockResolvedValue({ count: 0 });
  });

  it("rejects self-reference dependency", async () => {
    await expect(
      syncTaskDependenciesService(makeLeader(), TASK_A, {
        dependsOnTaskIds: [TASK_A],
      })
    ).rejects.toMatchObject({
      code: "TASK_DEPENDENCY_SELF_REFERENCE",
      statusCode: 409,
    });

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("aborts atomically when any added dependency creates a cycle", async () => {
    prismaMock.taskDependency.findMany.mockResolvedValue([
      {
        dependsOnTaskId: TASK_B,
        dependsOnTask: { id: TASK_B, title: "Task B", status: TaskStatus.DONE },
      },
    ]);
    prismaMock.task.findMany.mockResolvedValue([
      { id: TASK_C, projectId: PROJECT_ID, title: "Task C", status: TaskStatus.TODO },
    ]);
    // Existing edge: TASK_C -> TASK_A, so adding TASK_A -> TASK_C creates a cycle
    taskRepoMock.getProjectDependencyEdges.mockResolvedValue([
      { taskId: TASK_A, dependsOnTaskId: TASK_B },
      { taskId: TASK_C, dependsOnTaskId: TASK_A },
    ]);

    await expect(
      syncTaskDependenciesService(makeLeader(), TASK_A, {
        dependsOnTaskIds: [TASK_C],
      })
    ).rejects.toMatchObject({
      code: "TASK_DEPENDENCY_CYCLE",
      statusCode: 409,
    });

    expect(prismaMock.taskDependency.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.taskDependency.createMany).not.toHaveBeenCalled();
  });

  it("removes unchecked dependencies, adds new ones, and records TaskHistory in one transaction", async () => {
    prismaMock.taskDependency.findMany.mockResolvedValue([
      {
        dependsOnTaskId: TASK_B,
        dependsOnTask: { id: TASK_B, title: "Task B", status: TaskStatus.DONE },
      },
    ]);
    prismaMock.task.findMany.mockResolvedValue([
      { id: TASK_C, projectId: PROJECT_ID, title: "Task C", status: TaskStatus.TODO },
      { id: TASK_D, projectId: PROJECT_ID, title: "Task D", status: TaskStatus.IN_PROGRESS },
    ]);
    taskRepoMock.getProjectDependencyEdges.mockResolvedValue([
      { taskId: TASK_A, dependsOnTaskId: TASK_B },
    ]);

    await syncTaskDependenciesService(makeLeader(), TASK_A, {
      dependsOnTaskIds: [TASK_C, TASK_D],
    });

    expect(prismaMock.taskDependency.deleteMany).toHaveBeenCalledWith({
      where: {
        taskId: TASK_A,
        dependsOnTaskId: { in: [TASK_B] },
      },
    });
    expect(prismaMock.taskDependency.createMany).toHaveBeenCalledWith({
      data: [
        { taskId: TASK_A, dependsOnTaskId: TASK_C, createdById: LEADER_ID },
        { taskId: TASK_A, dependsOnTaskId: TASK_D, createdById: LEADER_ID },
      ],
    });

    const historyArgs = taskHistoryRepoMock.appendManyTaskHistories.mock.calls[0]?.[0];
    expect(historyArgs).toHaveLength(3);
    expect(historyArgs[0]).toMatchObject({ action: TaskHistoryAction.DEPENDENCY_REMOVED });
    expect(historyArgs[1]).toMatchObject({ action: TaskHistoryAction.DEPENDENCY_ADDED });
    expect(historyArgs[2]).toMatchObject({ action: TaskHistoryAction.DEPENDENCY_ADDED });
  });
});

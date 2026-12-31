import {
  DocumentCategory,
  ProjectStatus,
  SprintStatus,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { searchRepoMock, buildAccessibleProjectsWhereMock } = vi.hoisted(() => ({
  searchRepoMock: {
    findMatchingProjects: vi.fn(),
    findMatchingTasks: vi.fn(),
    findMatchingSprints: vi.fn(),
    findMatchingDocuments: vi.fn(),
  },
  buildAccessibleProjectsWhereMock: vi.fn(() => ({ id: "scope-filter" })),
}));

vi.mock("@/modules/search/search.repository", () => ({
  searchRepository: searchRepoMock,
}));

vi.mock("@/modules/authorization/project-access", () => ({
  buildAccessibleProjectsWhere: buildAccessibleProjectsWhereMock,
}));

import { PERMISSIONS, ROLES, type PermissionCode } from "@/modules/authorization/constants";
import { executeGlobalSearchService } from "@/modules/search/search.service";
import { formatTaskCode } from "@/modules/tasks/task.schema";
import type { AuthContext } from "@/types/auth";

function makeActor(permissions: PermissionCode[]): AuthContext {
  return {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "member@example.com",
    fullName: "Member User",
    status: UserStatus.ACTIVE,
    roles: [ROLES.MEMBER],
    permissions,
  };
}

describe("executeGlobalSearchService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchRepoMock.findMatchingProjects.mockResolvedValue([]);
    searchRepoMock.findMatchingTasks.mockResolvedValue([]);
    searchRepoMock.findMatchingSprints.mockResolvedValue([]);
    searchRepoMock.findMatchingDocuments.mockResolvedValue([]);
  });

  it("returns empty arrays and skips repository queries when query is empty or whitespace", async () => {
    const actor = makeActor([
      PERMISSIONS.PROJECT_READ,
      PERMISSIONS.TASK_READ,
      PERMISSIONS.SPRINT_READ,
      PERMISSIONS.DOCUMENT_READ,
    ]);

    const result = await executeGlobalSearchService(actor, "   ");

    expect(result).toEqual({
      projects: [],
      tasks: [],
      sprints: [],
      documents: [],
    });
    expect(buildAccessibleProjectsWhereMock).not.toHaveBeenCalled();
    expect(searchRepoMock.findMatchingProjects).not.toHaveBeenCalled();
    expect(searchRepoMock.findMatchingTasks).not.toHaveBeenCalled();
    expect(searchRepoMock.findMatchingSprints).not.toHaveBeenCalled();
    expect(searchRepoMock.findMatchingDocuments).not.toHaveBeenCalled();
  });

  it("gates each entity query by its corresponding read permission", async () => {
    const actor = makeActor([PERMISSIONS.TASK_READ, PERMISSIONS.DOCUMENT_READ]);

    await executeGlobalSearchService(actor, "  auth  ");

    expect(buildAccessibleProjectsWhereMock).toHaveBeenCalledWith(actor);
    expect(searchRepoMock.findMatchingProjects).not.toHaveBeenCalled();
    expect(searchRepoMock.findMatchingSprints).not.toHaveBeenCalled();
    expect(searchRepoMock.findMatchingTasks).toHaveBeenCalledWith({ id: "scope-filter" }, "auth");
    expect(searchRepoMock.findMatchingDocuments).toHaveBeenCalledWith(
      { id: "scope-filter" },
      "auth"
    );
  });

  it("trims and clamps search query length to 100 characters", async () => {
    const actor = makeActor([PERMISSIONS.PROJECT_READ]);
    const overlong = `  ${"a".repeat(140)}  `;

    await executeGlobalSearchService(actor, overlong);

    expect(searchRepoMock.findMatchingProjects).toHaveBeenCalledTimes(1);
    const passedQuery = searchRepoMock.findMatchingProjects.mock.calls[0]?.[1] as string;
    expect(passedQuery).toHaveLength(100);
    expect(passedQuery).toBe("a".repeat(100));
  });

  it("maps task code and flattens projectName across returned DTOs", async () => {
    const actor = makeActor([
      PERMISSIONS.PROJECT_READ,
      PERMISSIONS.TASK_READ,
      PERMISSIONS.SPRINT_READ,
      PERMISSIONS.DOCUMENT_READ,
    ]);
    const taskId = "22222222-2222-4222-8222-222222222222";
    const projectId = "33333333-3333-4333-8333-333333333333";

    searchRepoMock.findMatchingProjects.mockResolvedValue([
      { id: projectId, name: "Akatsuki Yui", status: ProjectStatus.ACTIVE },
    ]);
    searchRepoMock.findMatchingTasks.mockResolvedValue([
      {
        id: taskId,
        title: "Refactor search",
        status: TaskStatus.IN_PROGRESS,
        projectId,
        project: { name: "Akatsuki Yui" },
      },
    ]);
    searchRepoMock.findMatchingSprints.mockResolvedValue([
      {
        id: "44444444-4444-4444-8444-444444444444",
        name: "Sprint 1",
        status: SprintStatus.ACTIVE,
        projectId,
        project: { name: "Akatsuki Yui" },
      },
    ]);
    searchRepoMock.findMatchingDocuments.mockResolvedValue([
      {
        id: "55555555-5555-4555-8555-555555555555",
        title: "Architecture Spec",
        category: DocumentCategory.SPECIFICATION,
        projectId,
        project: { name: "Akatsuki Yui" },
      },
    ]);

    const result = await executeGlobalSearchService(actor, "Akatsuki");

    expect(result).toEqual({
      projects: [{ id: projectId, name: "Akatsuki Yui", status: ProjectStatus.ACTIVE }],
      tasks: [
        {
          id: taskId,
          code: formatTaskCode(taskId),
          title: "Refactor search",
          status: TaskStatus.IN_PROGRESS,
          projectId,
          projectName: "Akatsuki Yui",
        },
      ],
      sprints: [
        {
          id: "44444444-4444-4444-8444-444444444444",
          name: "Sprint 1",
          status: SprintStatus.ACTIVE,
          projectId,
          projectName: "Akatsuki Yui",
        },
      ],
      documents: [
        {
          id: "55555555-5555-4555-8555-555555555555",
          title: "Architecture Spec",
          category: DocumentCategory.SPECIFICATION,
          projectId,
          projectName: "Akatsuki Yui",
        },
      ],
    });
  });
});

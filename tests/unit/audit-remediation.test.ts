import React from "react";
import { ProjectStatus, SprintStatus, TaskPriority, TaskStatus, UserStatus } from "@prisma/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import type { TaskDetailDTO } from "@/modules/tasks/task.types";
import type { AuthContext } from "@/types/auth";

vi.mock("server-only", () => ({}));

const { findFilterOptionsByProjectMock, assertProjectReadAccessMock } = vi.hoisted(() => ({
  findFilterOptionsByProjectMock: vi.fn(),
  assertProjectReadAccessMock: vi.fn(),
}));

vi.mock("@/modules/sprints/sprint.repository", () => ({
  sprintRepository: {
    findFilterOptionsByProject: findFilterOptionsByProjectMock,
  },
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

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/projects/11111111-1111-4111-8111-111111111111/tasks/22222222",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...props }, children),
}));

vi.mock("@/modules/tasks/task.actions", () => ({
  deleteTaskAction: vi.fn(),
  syncTaskAssigneesAction: vi.fn(),
  updateTaskAction: vi.fn(),
  updateTaskStatusAction: vi.fn(),
}));

vi.mock("@/components/tasks/task-comments-panel", () => ({
  TaskCommentsPanel: () => React.createElement("div", { "data-testid": "comments-mock" }),
}));

vi.mock("@/components/tasks/task-dependencies-card", () => ({
  TaskDependenciesCard: () => React.createElement("div", { "data-testid": "dependencies-mock" }),
}));

vi.mock("@/components/tasks/task-history-timeline", () => ({
  TaskHistoryTimeline: () => React.createElement("div", { "data-testid": "history-mock" }),
}));

vi.mock("@/components/tasks/task-review-dialogs", () => ({
  TaskReviewDialogs: () => React.createElement("div", { "data-testid": "review-dialogs-mock" }),
}));

vi.mock("@/components/tasks/task-subtasks-card", () => ({
  TaskSubtasksCard: () => React.createElement("div", { "data-testid": "subtasks-mock" }),
}));

vi.mock("@/components/tasks/task-nudge-button", () => ({
  TaskNudgeButton: () => null,
}));

vi.mock("@/components/tasks/visibility-toggle-button", () => ({
  TaskVisibilityButton: () => null,
}));

vi.mock("@/components/gamification/task-kudos-button", () => ({
  TaskKudosButton: () => null,
}));

import { listProjectSprintFilterOptionsService } from "@/modules/sprints/sprint.service";
import { TaskDetailPanel } from "@/components/tasks/task-detail-panel";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const TASK_ID = "22222222-2222-4222-8222-222222222222";
const SPRINT_ID = "33333333-3333-4333-8333-333333333333";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";
const REVIEWER_ID = "55555555-5555-4555-8555-555555555555";
const LEADER_ID = "66666666-6666-4666-8666-666666666666";

const adminActor: AuthContext = {
  userId: ADMIN_ID,
  email: "admin@akatsuki.local",
  fullName: "Admin Test",
  status: UserStatus.ACTIVE,
  roles: [ROLES.ADMIN],
  permissions: [PERMISSIONS.PROJECT_READ, PERMISSIONS.SPRINT_READ, PERMISSIONS.DOCUMENT_READ],
};

const memberActor: AuthContext = {
  userId: REVIEWER_ID,
  email: "reviewer@akatsuki.local",
  fullName: "Reviewer Test",
  status: UserStatus.ACTIVE,
  roles: [ROLES.MEMBER],
  permissions: [PERMISSIONS.PROJECT_READ, PERMISSIONS.SPRINT_READ, PERMISSIONS.DOCUMENT_READ],
};

function makeReviewTask(): TaskDetailDTO {
  const now = new Date("2026-12-31T08:00:00.000Z");
  return {
    id: TASK_ID,
    code: "TSK-22222222",
    projectId: PROJECT_ID,
    sprintId: SPRINT_ID,
    sprint: {
      id: SPRINT_ID,
      name: "Sprint 1",
      status: SprintStatus.ACTIVE,
      isHidden: false,
    },
    project: {
      id: PROJECT_ID,
      name: "Akatsuki Yui",
      status: ProjectStatus.ACTIVE,
      leaderId: LEADER_ID,
    },
    createdById: LEADER_ID,
    createdBy: {
      id: LEADER_ID,
      fullName: "Leader Test",
      email: "leader@akatsuki.local",
    },
    title: "Implement audit remediation",
    description: "Task under review",
    priority: TaskPriority.HIGH,
    status: TaskStatus.REVIEW,
    startDate: now,
    deadline: new Date("2027-01-05T08:00:00.000Z"),
    estimateHours: 4,
    referenceLinks: [],
    progressNotes: null,
    completedAt: null,
    isHidden: false,
    isOverdue: false,
    dependencyCount: 0,
    dependentCount: 0,
    blockedByCount: 0,
    createdAt: now,
    updatedAt: now,
    assignees: [],
    dependencies: [],
    dependents: [],
    reviews: [],
  };
}

function renderTaskDetailPanel(overrides: {
  isLeaderOrAdmin: boolean;
  isReviewerOrLeaderOrAdmin?: boolean;
  canReviewTask: boolean;
  canUpdateTask?: boolean;
  canAssignTask?: boolean;
  status?: TaskStatus;
}) {
  const task = makeReviewTask();
  if (overrides.status) {
    task.status = overrides.status;
  }

  return renderToStaticMarkup(
    React.createElement(TaskDetailPanel, {
      task,
      currentUserId: REVIEWER_ID,
      assignableMembers: [],
      mentionableMembers: [],
      initialComments: [],
      initialSubtasks: [],
      candidateTasks: [],
      initialHistory: null,
      capabilities: {
        isAdmin: false,
        isLeaderOrAdmin: overrides.isLeaderOrAdmin,
        isReviewerOrLeaderOrAdmin: overrides.isReviewerOrLeaderOrAdmin,
        isAssignedMember: false,
        isInstructorOnly: false,
        canUpdateTask: overrides.canUpdateTask ?? true,
        canAssignTask: overrides.canAssignTask ?? true,
        canSubmitReview: false,
        canReviewTask: overrides.canReviewTask,
        canReadHistory: true,
      },
    })
  );
}

describe("Audit Remediation Unit Tests (F-11 & F-03)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertProjectReadAccessMock.mockResolvedValue({
      id: PROJECT_ID,
      status: ProjectStatus.ACTIVE,
    });
    findFilterOptionsByProjectMock.mockResolvedValue([
      { id: SPRINT_ID, name: "Sprint 1", status: SprintStatus.ACTIVE },
    ]);
  });

  describe("F-11: listProjectSprintFilterOptionsService includeHidden default", () => {
    it("defaults includeHidden to false even for Admin", async () => {
      const result = await listProjectSprintFilterOptionsService(adminActor, PROJECT_ID);

      expect(result).toHaveLength(1);
      expect(findFilterOptionsByProjectMock).toHaveBeenCalledWith(PROJECT_ID, false);
    });

    it("passes includeHidden=true only when explicitly requested by Admin", async () => {
      await listProjectSprintFilterOptionsService(adminActor, PROJECT_ID, { includeHidden: true });

      expect(findFilterOptionsByProjectMock).toHaveBeenCalledWith(PROJECT_ID, true);
    });

    it("keeps includeHidden=false for non-Admin even when includeHidden=true is requested", async () => {
      await listProjectSprintFilterOptionsService(memberActor, PROJECT_ID, { includeHidden: true });

      expect(findFilterOptionsByProjectMock).toHaveBeenCalledWith(PROJECT_ID, false);
    });
  });

  describe("F-03: TaskDetailPanel reviewer capability parity", () => {
    it("renders Approve/Reject controls for Reviewer while keeping leader-only edit/delete/assignee controls hidden", () => {
      const html = renderTaskDetailPanel({
        isLeaderOrAdmin: false,
        isReviewerOrLeaderOrAdmin: true,
        canReviewTask: true,
        canUpdateTask: true,
        canAssignTask: true,
        status: TaskStatus.REVIEW,
      });

      expect(html).toContain("Duyệt (Approve)");
      expect(html).toContain("Từ chối (Reject)");
      expect(html).not.toContain("Chỉnh sửa");
      expect(html).not.toContain("Xóa Task");
    });

    it("hides Approve/Reject controls when reviewer lacks canReviewTask", () => {
      const html = renderTaskDetailPanel({
        isLeaderOrAdmin: false,
        isReviewerOrLeaderOrAdmin: true,
        canReviewTask: false,
        status: TaskStatus.REVIEW,
      });

      expect(html).not.toContain("Duyệt (Approve)");
      expect(html).not.toContain("Từ chối (Reject)");
    });

    it("falls back to isLeaderOrAdmin when isReviewerOrLeaderOrAdmin is omitted", () => {
      const nonLeaderHtml = renderTaskDetailPanel({
        isLeaderOrAdmin: false,
        isReviewerOrLeaderOrAdmin: undefined,
        canReviewTask: true,
        status: TaskStatus.REVIEW,
      });
      expect(nonLeaderHtml).not.toContain("Duyệt (Approve)");
      expect(nonLeaderHtml).not.toContain("Từ chối (Reject)");

      const leaderHtml = renderTaskDetailPanel({
        isLeaderOrAdmin: true,
        isReviewerOrLeaderOrAdmin: undefined,
        canReviewTask: true,
        status: TaskStatus.REVIEW,
      });
      expect(leaderHtml).toContain("Duyệt (Approve)");
      expect(leaderHtml).toContain("Từ chối (Reject)");
      expect(leaderHtml).toContain("Chỉnh sửa");
      expect(leaderHtml).toContain("Xóa Task");
    });
  });
});

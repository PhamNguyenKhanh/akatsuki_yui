import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  DocumentCategory,
  ProjectStatus,
  ReviewDecision,
  SprintStatus,
  TaskHistoryAction,
  TaskPriority,
  TaskStatus,
  UserStatus,
} from "@prisma/client";
import { forbiddenError, unauthorizedError } from "@/lib/errors";
import { ROLES } from "@/modules/authorization/constants";
import type { AuthContext } from "@/types/auth";

vi.mock("server-only", () => ({}));

const {
  listProjectsForTaskExportMock,
  countExportableTasksMock,
  findTasksForReviewExportMock,
  findRelatedDocumentsForProjectsMock,
  recordTaskReviewExportAuditLogMock,
  requireAdminMock,
} = vi.hoisted(() => ({
  listProjectsForTaskExportMock: vi.fn(),
  countExportableTasksMock: vi.fn(),
  findTasksForReviewExportMock: vi.fn(),
  findRelatedDocumentsForProjectsMock: vi.fn(),
  recordTaskReviewExportAuditLogMock: vi.fn(),
  requireAdminMock: vi.fn(),
}));

vi.mock("@/modules/tasks/task-review-export.repository", () => ({
  listProjectsForTaskExport: listProjectsForTaskExportMock,
  countExportableTasks: countExportableTasksMock,
  findTasksForReviewExport: findTasksForReviewExportMock,
  findRelatedDocumentsForProjects: findRelatedDocumentsForProjectsMock,
  recordTaskReviewExportAuditLog: recordTaskReviewExportAuditLogMock,
}));

vi.mock("@/modules/authorization/require-auth", () => ({
  requireAdmin: requireAdminMock,
}));

import {
  taskReviewExportQuerySchema,
  taskReviewExportSummaryQuerySchema,
} from "@/modules/tasks/task-review-export.schema";
import {
  exportTasksForReviewService,
  getTaskReviewExportSummaryService,
} from "@/modules/tasks/task-review-export.service";
import { GET as exportRouteGet } from "@/app/api/v1/admin/task-review-export/route";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const SPRINT_ID = "22222222-2222-4222-8222-222222222222";
const TASK_TODO_ID = "33333333-3333-4333-8333-333333333333";
const TASK_REVIEW_ID = "44444444-4444-4444-8444-444444444444";
const DEP_TASK_ID = "55555555-5555-4555-8555-555555555555";
const DEPENDENT_TASK_ID = "66666666-6666-4666-8666-666666666666";

const adminActor: AuthContext = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  email: "admin@akatsuki.local",
  fullName: "System Admin",
  status: UserStatus.ACTIVE,
  roles: [ROLES.ADMIN],
  permissions: [],
};

const leaderActor: AuthContext = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  email: "leader@akatsuki.local",
  fullName: "Project Leader",
  status: UserStatus.ACTIVE,
  roles: [ROLES.LEADER],
  permissions: [],
};

const memberActor: AuthContext = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  email: "member@akatsuki.local",
  fullName: "Team Member",
  status: UserStatus.ACTIVE,
  roles: [ROLES.MEMBER],
  permissions: [],
};

const sampleUser = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  fullName: "Nguyen Van A",
  email: "a@akatsuki.local",
  status: UserStatus.ACTIVE,
};

const sampleReviewer = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
  fullName: "Tran Thi B",
  email: "b@akatsuki.local",
  status: UserStatus.ACTIVE,
};

function createRawTask(overrides: { id: string; status: TaskStatus; withReview?: boolean }) {
  const createdAt = new Date("2026-11-01T08:00:00.000Z");
  const updatedAt = new Date("2026-11-10T10:30:00.000Z");
  const deadline = new Date("2026-11-20T17:00:00.000Z");

  return {
    id: overrides.id,
    projectId: PROJECT_ID,
    sprintId: SPRINT_ID,
    createdById: sampleUser.id,
    title: overrides.status === TaskStatus.TODO ? "Thiết kế API Export" : "Hoàn thiện luồng Review",
    description: "Mô tả chi tiết công việc cần thực hiện.",
    priority: TaskPriority.HIGH,
    status: overrides.status,
    startDate: new Date("2026-11-02T08:00:00.000Z"),
    deadline,
    estimateHours: 6.5,
    referenceLinks: ["https://github.com/akatsuki/repo/pull/42"],
    progressNotes: "Đã hoàn thành 90%, còn kiểm tra edge cases.",
    completedAt: null,
    createdAt,
    updatedAt,
    createdBy: sampleUser,
    project: {
      id: PROJECT_ID,
      name: "Akatsuki Yui Core",
      status: ProjectStatus.ACTIVE,
      description: "Internal team project management system",
      objectives: "Deliver reliable sprint workflows",
      scope: "MVP modules",
      repositoryUrl: "https://github.com/akatsuki/yui",
      technologies: ["Next.js", "Prisma", "PostgreSQL"],
      startDate: new Date("2026-10-01T00:00:00.000Z"),
      endDate: new Date("2027-01-01T00:00:00.000Z"),
      archivedAt: null,
      leader: sampleReviewer,
      instructor: null,
    },
    sprint: {
      id: SPRINT_ID,
      name: "Sprint 10",
      goal: "Admin review tooling",
      status: SprintStatus.ACTIVE,
      startDate: new Date("2026-11-01T00:00:00.000Z"),
      endDate: new Date("2026-11-15T00:00:00.000Z"),
      activatedAt: new Date("2026-11-01T00:00:00.000Z"),
      completedAt: null,
      cancelledAt: null,
    },
    assignees: [
      {
        id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
        assignedAt: new Date("2026-11-01T09:00:00.000Z"),
        removedAt: null,
        user: sampleUser,
        assignedBy: sampleReviewer,
      },
      {
        id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
        assignedAt: new Date("2026-11-01T08:30:00.000Z"),
        removedAt: new Date("2026-11-02T09:00:00.000Z"),
        user: sampleReviewer,
        assignedBy: sampleReviewer,
      },
    ],
    dependencies: [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        dependsOnTaskId: DEP_TASK_ID,
        createdAt,
        createdBy: sampleReviewer,
        dependsOnTask: {
          id: DEP_TASK_ID,
          title: "Khởi tạo Prisma schema",
          status: TaskStatus.DONE,
          priority: TaskPriority.CRITICAL,
          deadline,
        },
      },
    ],
    dependents: [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
        taskId: DEPENDENT_TASK_ID,
        createdAt,
        createdBy: sampleReviewer,
        task: {
          id: DEPENDENT_TASK_ID,
          title: "Viết E2E cho export",
          status: TaskStatus.TODO,
          priority: TaskPriority.MEDIUM,
          deadline,
        },
      },
    ],
    reviews: overrides.withReview
      ? [
          {
            id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
            decision: ReviewDecision.REJECTED,
            reason: "Thiếu kiểm tra quyền Admin ở backend.",
            reviewedAt: new Date("2026-11-08T14:00:00.000Z"),
            submittedBy: sampleUser,
            reviewer: sampleReviewer,
          },
        ]
      : [],
    history: [
      {
        id: "ffffffff-ffff-4fff-8fff-fffffffffff1",
        action: TaskHistoryAction.CREATED,
        fromStatus: null,
        toStatus: TaskStatus.TODO,
        reason: null,
        oldValue: null,
        newValue: { title: "Task created" },
        metadata: null,
        createdAt,
        actor: sampleUser,
      },
      ...(overrides.withReview
        ? [
            {
              id: "ffffffff-ffff-4fff-8fff-fffffffffff2",
              action: TaskHistoryAction.REVIEW_SUBMITTED,
              fromStatus: TaskStatus.IN_PROGRESS,
              toStatus: TaskStatus.REVIEW,
              reason: "Đã sửa xong và gửi lại review.",
              oldValue: { status: "IN_PROGRESS" },
              newValue: { status: "REVIEW" },
              metadata: { attempt: 2 },
              createdAt: new Date("2026-11-09T11:00:00.000Z"),
              actor: sampleUser,
            },
          ]
        : []),
    ],
    comments: [
      {
        id: "99999999-9999-4999-8999-999999999991",
        content: "Đã đính kèm PR mới nhất.",
        mentionedUserIds: [sampleReviewer.id],
        createdAt: new Date("2026-11-09T11:05:00.000Z"),
        updatedAt: new Date("2026-11-09T11:05:00.000Z"),
        author: sampleUser,
      },
    ],
    subtasks: [
      {
        id: "88888888-8888-4888-8888-888888888881",
        title: "Viết serializer JSON",
        isCompleted: true,
        sortOrder: 0,
        createdAt,
        updatedAt,
        createdBy: sampleUser,
      },
    ],
  };
}

describe("Task Review Export — Schema Validation", () => {
  it("accepts TODO, IN_PROGRESS, and REVIEW and defaults format=json, includeArchived=true", () => {
    const parsedTodo = taskReviewExportQuerySchema.safeParse({ status: "TODO" });
    expect(parsedTodo.success).toBe(true);
    if (parsedTodo.success) {
      expect(parsedTodo.data).toEqual({
        status: TaskStatus.TODO,
        format: "json",
        projectId: undefined,
        includeArchived: true,
        download: false,
      });
    }

    const parsedInProgress = taskReviewExportQuerySchema.safeParse({ status: "IN_PROGRESS" });
    expect(parsedInProgress.success).toBe(true);
    if (parsedInProgress.success) {
      expect(parsedInProgress.data).toEqual({
        status: TaskStatus.IN_PROGRESS,
        format: "json",
        projectId: undefined,
        includeArchived: true,
        download: false,
      });
    }

    const parsedReview = taskReviewExportQuerySchema.safeParse({
      status: "REVIEW",
      format: "MARKDOWN",
      projectId: PROJECT_ID,
      includeArchived: "false",
      download: "1",
    });
    expect(parsedReview.success).toBe(true);
    if (parsedReview.success) {
      expect(parsedReview.data).toEqual({
        status: TaskStatus.REVIEW,
        format: "markdown",
        projectId: PROJECT_ID,
        includeArchived: false,
        download: true,
      });
    }
  });

  it("rejects non-exportable task statuses (DONE) and invalid formats", () => {
    expect(taskReviewExportQuerySchema.safeParse({ status: "DONE" }).success).toBe(false);
    expect(taskReviewExportQuerySchema.safeParse({ status: "UNKNOWN" }).success).toBe(false);
    expect(taskReviewExportQuerySchema.safeParse({ status: "TODO", format: "csv" }).success).toBe(
      false
    );
    expect(taskReviewExportSummaryQuerySchema.safeParse({ projectId: "not-a-uuid" }).success).toBe(
      false
    );
  });
});

describe("Task Review Export — Service & Authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listProjectsForTaskExportMock.mockResolvedValue([
      { id: PROJECT_ID, name: "Akatsuki Yui Core", status: ProjectStatus.ACTIVE },
    ]);
    countExportableTasksMock.mockResolvedValue({
      todoCount: 3,
      inProgressCount: 4,
      reviewCount: 2,
    });
    findRelatedDocumentsForProjectsMock.mockResolvedValue([
      {
        id: "77777777-7777-4777-8777-777777777771",
        projectId: PROJECT_ID,
        sprintId: null,
        title: "Architecture Spec",
        url: "https://docs.example.com/arch",
        category: DocumentCategory.SPECIFICATION,
        description: "System architecture",
        isPinned: true,
        createdAt: new Date("2026-10-05T00:00:00.000Z"),
        updatedAt: new Date("2026-10-05T00:00:00.000Z"),
        uploadedBy: sampleReviewer,
      },
      {
        id: "77777777-7777-4777-8777-777777777772",
        projectId: PROJECT_ID,
        sprintId: SPRINT_ID,
        title: "Sprint 10 Checklist",
        url: "https://docs.example.com/s10",
        category: DocumentCategory.REPORT,
        description: null,
        isPinned: false,
        createdAt: new Date("2026-11-01T00:00:00.000Z"),
        updatedAt: new Date("2026-11-01T00:00:00.000Z"),
        uploadedBy: sampleUser,
      },
    ]);
    recordTaskReviewExportAuditLogMock.mockResolvedValue(undefined);
  });

  it("blocks non-Admin actors (LEADER, MEMBER) with 403 Forbidden", async () => {
    await expect(getTaskReviewExportSummaryService(leaderActor)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(
      exportTasksForReviewService(memberActor, { status: "TODO", format: "json" })
    ).rejects.toMatchObject({
      statusCode: 403,
    });
    expect(findTasksForReviewExportMock).not.toHaveBeenCalled();
  });

  it("exports TODO tasks completely in JSON without fabricating review data and logs AuditLog", async () => {
    findTasksForReviewExportMock.mockResolvedValue([
      createRawTask({ id: TASK_TODO_ID, status: TaskStatus.TODO, withReview: false }),
    ]);

    const result = await exportTasksForReviewService(adminActor, {
      status: "TODO",
      format: "json",
    });

    expect(result.status).toBe(TaskStatus.TODO);
    expect(result.format).toBe("json");
    expect(result.taskCount).toBe(1);
    expect(result.fileName).toMatch(/^tasks-todo-export-.*\.json$/);

    const parsedJson = JSON.parse(result.content);
    expect(parsedJson.exportMetadata.targetStatus).toBe("TODO");
    expect(parsedJson.exportMetadata.totalTasks).toBe(1);
    expect(parsedJson.relatedDocuments).toHaveLength(2);

    const task = parsedJson.tasks[0];
    expect(task.taskInformation.id).toBe(TASK_TODO_ID);
    expect(task.assignment.currentAssignees).toHaveLength(1);
    expect(task.assignment.removedAssignees).toHaveLength(1);
    expect(task.progress.subtasks).toHaveLength(1);
    expect(task.dependencies.dependsOn).toHaveLength(1);
    expect(task.dependencies.dependedBy).toHaveLength(1);
    expect(task.references.referenceLinks).toEqual(["https://github.com/akatsuki/repo/pull/42"]);
    expect(task.references.projectDocumentIds).toEqual(["77777777-7777-4777-8777-777777777771"]);
    expect(task.references.sprintDocumentIds).toEqual(["77777777-7777-4777-8777-777777777772"]);
    expect(task.review.latestSubmission).toBeNull();
    expect(task.result.latestDecision).toBeNull();

    expect(recordTaskReviewExportAuditLogMock).toHaveBeenCalledTimes(1);
    expect(recordTaskReviewExportAuditLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: adminActor.userId,
        status: TaskStatus.TODO,
        format: "json",
        taskCount: 1,
      })
    );
  });

  it("exports REVIEW tasks in Markdown with clearly separated Task Information, Review, Result, and History", async () => {
    findTasksForReviewExportMock.mockResolvedValue([
      createRawTask({ id: TASK_REVIEW_ID, status: TaskStatus.REVIEW, withReview: true }),
    ]);

    const result = await exportTasksForReviewService(adminActor, {
      status: "REVIEW",
      format: "markdown",
    });

    expect(result.format).toBe("markdown");
    expect(result.fileName).toMatch(/^tasks-in-review-export-.*\.md$/);
    expect(result.taskCount).toBe(1);

    const task = result.payload.tasks[0];
    expect(task.review.latestSubmission?.submittedBy.id).toBe(sampleUser.id);
    expect(task.result.latestDecision?.decision).toBe(ReviewDecision.REJECTED);
    expect(task.result.latestDecision?.reason).toContain("Thiếu kiểm tra quyền Admin");

    expect(result.content).toContain("# Task Review Export — REVIEW");
    expect(result.content).toContain("### Task Information");
    expect(result.content).toContain("### Review");
    expect(result.content).toContain("### Result");
    expect(result.content).toContain("### History (2)");
    expect(result.content).toContain("Thiếu kiểm tra quyền Admin ở backend.");
  });

  it("exports IN_PROGRESS tasks with full context and tasks-in-progress-export filename", async () => {
    findTasksForReviewExportMock.mockResolvedValue([
      createRawTask({ id: TASK_TODO_ID, status: TaskStatus.IN_PROGRESS, withReview: true }),
    ]);

    const result = await exportTasksForReviewService(adminActor, {
      status: "IN_PROGRESS",
      format: "json",
    });

    expect(result.status).toBe(TaskStatus.IN_PROGRESS);
    expect(result.taskCount).toBe(1);
    expect(result.fileName).toMatch(/^tasks-in-progress-export-.*\.json$/);
    const parsedJson = JSON.parse(result.content);
    expect(parsedJson.exportMetadata.targetStatus).toBe("IN_PROGRESS");
    expect(parsedJson.tasks[0].taskInformation.status).toBe("IN_PROGRESS");
    expect(recordTaskReviewExportAuditLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: adminActor.userId,
        status: TaskStatus.IN_PROGRESS,
        format: "json",
        taskCount: 1,
      })
    );
  });

  it("handles 0 matching tasks gracefully without errors", async () => {
    findTasksForReviewExportMock.mockResolvedValue([]);
    findRelatedDocumentsForProjectsMock.mockResolvedValue([]);

    const result = await exportTasksForReviewService(adminActor, {
      status: "REVIEW",
      format: "json",
    });

    expect(result.taskCount).toBe(0);
    expect(result.payload.tasks).toEqual([]);
    expect(result.payload.relatedDocuments).toEqual([]);
  });
});

describe("Task Review Export — API Route Handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue(adminActor);
    listProjectsForTaskExportMock.mockResolvedValue([
      { id: PROJECT_ID, name: "Akatsuki Yui Core", status: ProjectStatus.ACTIVE },
    ]);
    countExportableTasksMock.mockResolvedValue({
      todoCount: 5,
      inProgressCount: 3,
      reviewCount: 2,
    });
    findTasksForReviewExportMock.mockResolvedValue([
      createRawTask({ id: TASK_REVIEW_ID, status: TaskStatus.REVIEW, withReview: true }),
    ]);
    findRelatedDocumentsForProjectsMock.mockResolvedValue([]);
    recordTaskReviewExportAuditLogMock.mockResolvedValue(undefined);
  });

  it("returns 401 when unauthenticated and 403 when non-Admin", async () => {
    requireAdminMock.mockRejectedValueOnce(unauthorizedError());
    const unauthRes = await exportRouteGet(
      new NextRequest("http://localhost/api/v1/admin/task-review-export?status=TODO")
    );
    expect(unauthRes.status).toBe(401);

    requireAdminMock.mockRejectedValueOnce(forbiddenError());
    const forbiddenRes = await exportRouteGet(
      new NextRequest("http://localhost/api/v1/admin/task-review-export?status=TODO")
    );
    expect(forbiddenRes.status).toBe(403);
  });

  it("returns summary counts when mode=summary", async () => {
    const res = await exportRouteGet(
      new NextRequest("http://localhost/api/v1/admin/task-review-export?mode=summary")
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.todoCount).toBe(5);
    expect(body.data.inProgressCount).toBe(3);
    expect(body.data.reviewCount).toBe(2);
  });

  it("returns JSON envelope by default and raw file attachment when download=true", async () => {
    const jsonRes = await exportRouteGet(
      new NextRequest("http://localhost/api/v1/admin/task-review-export?status=REVIEW&format=json")
    );
    expect(jsonRes.status).toBe(200);
    const body = await jsonRes.json();
    expect(body.data.taskCount).toBe(1);
    expect(body.data.fileName).toMatch(/^tasks-in-review-export-.*\.json$/);

    const downloadRes = await exportRouteGet(
      new NextRequest(
        "http://localhost/api/v1/admin/task-review-export?status=REVIEW&format=markdown&download=true"
      )
    );
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get("content-type")).toContain("text/markdown");
    expect(downloadRes.headers.get("content-disposition")).toContain("attachment;");
    expect(downloadRes.headers.get("x-export-task-count")).toBe("1");
  });
});

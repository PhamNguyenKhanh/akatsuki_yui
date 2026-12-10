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
import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";

export const EXPORTABLE_TASK_STATUSES = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.REVIEW,
] as const;
export type ExportableTaskStatus = (typeof EXPORTABLE_TASK_STATUSES)[number];

export const TASK_EXPORT_FORMATS = ["json", "markdown"] as const;
export type TaskExportFormat = (typeof TASK_EXPORT_FORMATS)[number];

const booleanQueryParamSchema = (defaultValue: boolean) =>
  z.preprocess(
    (raw) => {
      if (raw === undefined || raw === null || raw === "") {
        return defaultValue;
      }
      if (typeof raw === "boolean") {
        return raw;
      }
      if (typeof raw === "string") {
        const normalized = raw.trim().toLowerCase();
        if (normalized === "true" || normalized === "1") return true;
        if (normalized === "false" || normalized === "0") return false;
      }
      return raw;
    },
    z.boolean({ message: "Giá trị boolean không hợp lệ." })
  );

const optionalProjectIdSchema = z.preprocess((raw) => {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === "string" && (raw.trim() === "" || raw.trim().toUpperCase() === "ALL")) {
    return undefined;
  }
  return raw;
}, uuidSchema.optional());

export const taskReviewExportSummaryQuerySchema = z.object({
  projectId: optionalProjectIdSchema,
  includeArchived: booleanQueryParamSchema(true),
});

export const taskReviewExportQuerySchema = z.object({
  status: z.enum(EXPORTABLE_TASK_STATUSES, {
    message: "Trạng thái export chỉ hỗ trợ TODO, IN_PROGRESS hoặc REVIEW.",
  }),
  format: z.preprocess(
    (raw) => {
      if (raw === undefined || raw === null || raw === "") return "json";
      return typeof raw === "string" ? raw.trim().toLowerCase() : raw;
    },
    z.enum(TASK_EXPORT_FORMATS, { message: "Định dạng export chỉ hỗ trợ json hoặc markdown." })
  ),
  projectId: optionalProjectIdSchema,
  includeArchived: booleanQueryParamSchema(true),
  download: booleanQueryParamSchema(false),
});

export type ParsedTaskReviewExportSummaryQuery = z.infer<typeof taskReviewExportSummaryQuerySchema>;
export type ParsedTaskReviewExportQuery = z.infer<typeof taskReviewExportQuerySchema>;

export interface ExportUserRef {
  id: string;
  fullName: string;
  email: string;
  status: UserStatus;
}

export interface ExportAssigneeRecord {
  id: string;
  user: ExportUserRef;
  assignedBy: ExportUserRef;
  assignedAt: string;
  removedAt: string | null;
}

export interface ExportSubtaskRecord {
  id: string;
  title: string;
  isCompleted: boolean;
  sortOrder: number;
  createdBy: ExportUserRef;
  createdAt: string;
  updatedAt: string;
}

export interface ExportDependencyRecord {
  id: string;
  relatedTaskId: string;
  relatedTaskCode: string;
  relatedTaskTitle: string;
  relatedTaskStatus: TaskStatus;
  relatedTaskPriority: TaskPriority;
  relatedTaskDeadline: string;
  createdBy: ExportUserRef;
  createdAt: string;
}

export interface ExportDocumentRecord {
  id: string;
  projectId: string;
  sprintId: string | null;
  title: string;
  url: string;
  category: DocumentCategory;
  description: string | null;
  isPinned: boolean;
  uploadedBy: ExportUserRef;
  createdAt: string;
  updatedAt: string;
}

export interface ExportReviewSubmissionRecord {
  historyId: string;
  submittedBy: ExportUserRef;
  submittedAt: string;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  reason: string | null;
  metadata: unknown;
}

export interface ExportReviewRecord {
  id: string;
  submittedBy: ExportUserRef | null;
  reviewer: ExportUserRef;
  decision: ReviewDecision;
  reason: string;
  reviewedAt: string;
}

export interface ExportTaskCommentRecord {
  id: string;
  author: ExportUserRef;
  content: string;
  mentionedUserIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ExportTaskHistoryRecord {
  id: string;
  actor: ExportUserRef;
  action: TaskHistoryAction;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  reason: string | null;
  oldValue: unknown;
  newValue: unknown;
  metadata: unknown;
  createdAt: string;
}

export interface ExportTaskContext {
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
    description: string | null;
    objectives: string | null;
    scope: string | null;
    repositoryUrl: string | null;
    technologies: unknown;
    startDate: string;
    endDate: string;
    archivedAt: string | null;
    leader: ExportUserRef;
    instructor: ExportUserRef | null;
  };
  sprint: {
    id: string;
    name: string;
    goal: string | null;
    status: SprintStatus;
    startDate: string;
    endDate: string;
    activatedAt: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
  } | null;
}

export interface ExportedTaskItem {
  taskInformation: {
    id: string;
    code: string;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    createdBy: ExportUserRef;
    createdAt: string;
    updatedAt: string;
    completedAt: string | null;
  };
  context: ExportTaskContext;
  assignment: {
    currentAssignees: ExportAssigneeRecord[];
    removedAssignees: ExportAssigneeRecord[];
  };
  schedule: {
    startDate: string | null;
    deadline: string;
    estimateHours: number | null;
  };
  progress: {
    progressNotes: string | null;
    subtasks: ExportSubtaskRecord[];
  };
  dependencies: {
    dependsOn: ExportDependencyRecord[];
    dependedBy: ExportDependencyRecord[];
  };
  references: {
    referenceLinks: string[];
    projectDocumentIds: string[];
    sprintDocumentIds: string[];
  };
  review: {
    latestSubmission: ExportReviewSubmissionRecord | null;
    submissions: ExportReviewSubmissionRecord[];
    reviewEntries: ExportReviewRecord[];
  };
  result: {
    latestDecision: ExportReviewRecord | null;
    decisions: ExportReviewRecord[];
  };
  comments: ExportTaskCommentRecord[];
  history: ExportTaskHistoryRecord[];
}

export interface TaskReviewExportPayload {
  exportMetadata: {
    schemaVersion: "1.0";
    exportedAt: string;
    exportedBy: {
      id: string;
      fullName: string;
      email: string;
    };
    targetStatus: ExportableTaskStatus;
    format: TaskExportFormat;
    filters: {
      projectId: string | null;
      includeArchived: boolean;
    };
    totalTasks: number;
    totalProjects: number;
    totalRelatedDocuments: number;
  };
  relatedDocuments: ExportDocumentRecord[];
  tasks: ExportedTaskItem[];
}

export interface TaskReviewExportProjectOption {
  id: string;
  name: string;
  status: ProjectStatus;
}

export interface TaskReviewExportSummary {
  todoCount: number;
  inProgressCount: number;
  reviewCount: number;
  filters: {
    projectId: string | null;
    includeArchived: boolean;
  };
  projects: TaskReviewExportProjectOption[];
}

export interface TaskReviewExportResult {
  fileName: string;
  format: TaskExportFormat;
  mimeType: string;
  status: ExportableTaskStatus;
  taskCount: number;
  exportedAt: string;
  content: string;
  payload: TaskReviewExportPayload;
}

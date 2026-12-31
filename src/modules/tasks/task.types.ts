import type {
  Prisma,
  ProjectStatus,
  ReviewDecision,
  SprintStatus,
  TaskHistoryAction,
  TaskPriority,
  TaskStatus,
  UserStatus,
} from "@prisma/client";

export interface TaskSprintRefDTO {
  id: string;
  name: string;
  status: SprintStatus;
  isHidden?: boolean;
}

export interface TaskUserSummaryDTO {
  id: string;
  fullName: string;
  email: string;
  status: UserStatus;
}

export interface TaskAssigneeDTO {
  id: string;
  taskId: string;
  userId: string;
  assignedById: string;
  assignedAt: Date;
  user: TaskUserSummaryDTO;
  assignedBy: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface TaskDependencyItemDTO {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  createdById: string;
  createdAt: Date;
  dependsOnTask: {
    id: string;
    code: string;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    deadline: Date;
  };
}

export interface TaskDependentItemDTO {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  task: {
    id: string;
    code: string;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    deadline: Date;
  };
}

export interface TaskReviewDTO {
  id: string;
  taskId: string;
  submittedById: string | null;
  reviewerId: string;
  decision: ReviewDecision;
  reason: string;
  reviewedAt: Date;
  submittedBy: {
    id: string;
    fullName: string;
    email: string;
  } | null;
  reviewer: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface TaskBlockerRefDTO {
  id: string;
  code: string;
  title: string;
  status: TaskStatus;
}

export interface MemberWorkloadDTO {
  activeTaskCount: number;
  activeEstimateHours: number;
}

export interface TaskSubtaskStatsDTO {
  total: number;
  completed: number;
}

export interface TaskSummaryDTO {
  id: string;
  code: string;
  projectId: string;
  sprintId?: string | null;
  sprint?: TaskSprintRefDTO | null;
  createdById: string;
  createdBy: {
    id: string;
    fullName: string;
    email: string;
  };
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: Date | null;
  deadline: Date;
  estimateHours: number | null;
  referenceLinks: string[];
  progressNotes: string | null;
  completedAt: Date | null;
  isHidden?: boolean;
  isOverdue: boolean;
  assignees: TaskAssigneeDTO[];
  dependencyCount: number;
  blockedByCount: number;
  blockedByTasks?: TaskBlockerRefDTO[];
  dependentCount: number;
  subtaskStats?: TaskSubtaskStatsDTO;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskDetailDTO extends TaskSummaryDTO {
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
    leaderId: string;
  };
  dependencies: TaskDependencyItemDTO[];
  dependents: TaskDependentItemDTO[];
  reviews: TaskReviewDTO[];
}

export interface ProjectTaskSummaryStatsDTO {
  totalTasks: number;
  todoCount: number;
  inProgressCount: number;
  reviewCount: number;
  doneCount: number;
  overdueCount: number;
}

export interface MyAssignedTaskDTO {
  id: string;
  code: string;
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  deadline: Date;
  isOverdue: boolean;
}

export interface ProjectTaskOptionDTO {
  id: string;
  code: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: Date;
}

export interface TaskHistoryActorDTO {
  id: string;
  fullName: string;
  email: string;
}

export interface TaskHistoryItemDTO {
  id: string;
  taskId: string;
  actorId: string;
  actor: TaskHistoryActorDTO;
  action: TaskHistoryAction;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  reason: string | null;
  oldValue: Prisma.JsonValue | null;
  newValue: Prisma.JsonValue | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
}

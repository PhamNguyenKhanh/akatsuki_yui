import type { ProjectStatus, SprintStatus } from "@prisma/client";
import type { TaskSummaryDTO } from "@/modules/tasks/task.types";

export interface SprintTaskStatsDTO {
  totalTasks: number;
  todoCount: number;
  inProgressCount: number;
  reviewCount: number;
  doneCount: number;
  remainingTaskCount: number;
  overdueCount: number;
  progressPercent: number;
  tasksWithEstimateCount: number;
  totalEstimateHours: number;
  completedEstimateHours: number;
  remainingEstimateHours: number;
}

export interface SprintOverlapWarningDTO {
  id: string;
  name: string;
  status: SprintStatus;
  startDate: Date;
  endDate: Date;
}

export interface SprintTargetOptionDTO {
  id: string;
  name: string;
  status: SprintStatus;
  startDate: Date;
  endDate: Date;
}

export interface SprintActivityItemDTO {
  id: string;
  action: string;
  description: string | null;
  actorName: string | null;
  createdAt: Date;
}

export interface SprintSummaryDTO {
  id: string;
  projectId: string;
  createdById: string;
  createdBy: {
    id: string;
    fullName: string;
    email: string;
  };
  name: string;
  goal: string | null;
  startDate: Date;
  endDate: Date;
  status: SprintStatus;
  activatedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  isHidden?: boolean;
  createdAt: Date;
  updatedAt: Date;
  taskStats: SprintTaskStatsDTO;
}

export interface SprintDetailDTO extends SprintSummaryDTO {
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
    leaderId: string;
  };
  tasks: TaskSummaryDTO[];
  activities: SprintActivityItemDTO[];
}

export interface SprintCompletionPreviewDTO {
  sprint: SprintSummaryDTO;
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
  };
  doneTasksCount: number;
  unfinishedTasks: TaskSummaryDTO[];
  availableTargetSprints: SprintTargetOptionDTO[];
}

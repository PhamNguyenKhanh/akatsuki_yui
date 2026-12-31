import type { DocumentCategory, ProjectStatus, SprintStatus, TaskStatus } from "@prisma/client";

export interface GlobalSearchProjectDTO {
  id: string;
  name: string;
  status: ProjectStatus;
}

export interface GlobalSearchTaskDTO {
  id: string;
  code: string;
  title: string;
  status: TaskStatus;
  projectId: string;
  projectName: string;
}

export interface GlobalSearchSprintDTO {
  id: string;
  name: string;
  status: SprintStatus;
  projectId: string;
  projectName: string;
}

export interface GlobalSearchDocumentDTO {
  id: string;
  title: string;
  category: DocumentCategory;
  projectId: string;
  projectName: string;
}

export interface GlobalSearchResultDTO {
  projects: GlobalSearchProjectDTO[];
  tasks: GlobalSearchTaskDTO[];
  sprints: GlobalSearchSprintDTO[];
  documents: GlobalSearchDocumentDTO[];
}

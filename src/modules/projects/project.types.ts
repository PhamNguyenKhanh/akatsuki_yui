import type { ProjectStatus, UserStatus } from "@prisma/client";

export interface ProjectUserSummaryDTO {
  id: string;
  fullName: string;
  email: string;
  status: UserStatus;
}

export interface ProjectDTO {
  id: string;
  name: string;
  description: string | null;
  objectives: string | null;
  scope: string | null;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  repositoryUrl: string | null;
  technologies: string[];
  templateId: string | null;
  template: {
    id: string;
    name: string;
    isActive: boolean;
  } | null;
  leaderId: string;
  leader: ProjectUserSummaryDTO;
  instructorId: string | null;
  instructor: ProjectUserSummaryDTO | null;
  createdById: string;
  createdBy: ProjectUserSummaryDTO;
  activeMemberCount: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectCandidateUserDTO {
  id: string;
  fullName: string;
}

export interface ActiveProjectSummaryDTO {
  id: string;
  name: string;
}

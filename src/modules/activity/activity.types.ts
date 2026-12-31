import type { ProjectStatus } from "@prisma/client";
import type { ActivityRecordSource } from "@/modules/activity/activity.schema";

export interface ActivityActorDTO {
  id: string;
  fullName: string;
  email: string;
}

export interface ActivityEntryDTO {
  id: string;
  cursorKey: string;
  source: ActivityRecordSource;
  entityType: string;
  entityId: string | null;
  projectId: string | null;
  projectName: string | null;
  projectStatus: ProjectStatus | null;
  action: string;
  actor: ActivityActorDTO | null;
  summary: string;
  targetUrl: string | null;
  createdAt: string;
}

import type { ProjectMemberRole, UserStatus } from "@prisma/client";
import type { RoleName } from "@/modules/authorization/constants";

export interface ProjectMemberDTO {
  id: string;
  projectId: string;
  userId: string;
  projectRole: ProjectMemberRole;
  joinedAt: string;
  leftAt: string | null;
  user: {
    id: string;
    fullName: string;
    email: string;
    equippedBadgeCode?: string | null;
    status: UserStatus;
    workspaceRoles: RoleName[];
  };
}

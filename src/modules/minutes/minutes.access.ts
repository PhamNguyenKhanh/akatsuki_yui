import "server-only";
import { ProjectMemberRole, ProjectStatus, type Prisma } from "@prisma/client";
import { badRequestError, conflictError, forbiddenError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { uuidSchema } from "@/lib/validations/common";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import { assertProjectReadAccess, isWorkspaceAdmin } from "@/modules/authorization/project-access";
import type { AuthContext } from "@/types/auth";

export type AccessibleMinutesProject = Awaited<ReturnType<typeof assertProjectReadAccess>>;

export function parseMinutesId(minutesId: string): string {
  const parsed = uuidSchema.safeParse(minutesId);
  if (!parsed.success) {
    throw badRequestError("Minutes ID không đúng định dạng UUID.", [
      { field: "minutesId", message: "Minutes ID không hợp lệ." },
    ]);
  }
  return parsed.data;
}

export function canActorEditMinutes(
  actor: AuthContext,
  project: Pick<AccessibleMinutesProject, "status" | "leaderId" | "members">
): boolean {
  if (project.status === ProjectStatus.ARCHIVED) {
    return false;
  }
  if (isWorkspaceAdmin(actor) || project.leaderId === actor.userId) {
    return true;
  }
  return project.members.some(
    (member) =>
      member.projectRole === ProjectMemberRole.LEADER ||
      member.projectRole === ProjectMemberRole.REVIEWER
  );
}

export function canActorEditMinutesConfig(
  actor: AuthContext,
  project: Pick<AccessibleMinutesProject, "status" | "leaderId" | "members">
): boolean {
  if (project.status === ProjectStatus.ARCHIVED) {
    return false;
  }
  if (isWorkspaceAdmin(actor) || project.leaderId === actor.userId) {
    return true;
  }
  return project.members.some((member) => member.projectRole === ProjectMemberRole.LEADER);
}

export async function assertMinutesReadAccess(
  actor: AuthContext,
  projectId: string,
  tx: Prisma.TransactionClient = prisma
): Promise<AccessibleMinutesProject> {
  assertPermission(actor, PERMISSIONS.MEETING_READ);
  return assertProjectReadAccess(actor, projectId, tx);
}

export async function assertMinutesWriteAccess(
  actor: AuthContext,
  projectId: string,
  tx: Prisma.TransactionClient = prisma
): Promise<AccessibleMinutesProject> {
  assertPermission(actor, PERMISSIONS.MEETING_READ);
  const project = await assertProjectReadAccess(actor, projectId, tx);
  if (project.status === ProjectStatus.ARCHIVED) {
    throw conflictError(
      "PROJECT_ARCHIVED",
      "Project đang ở trạng thái ARCHIVED và bị khóa chỉnh sửa biên bản họp."
    );
  }
  if (!canActorEditMinutes(actor, project)) {
    throw forbiddenError(
      "Chỉ thành viên nhóm (Leader/Member) hoặc Admin mới có quyền tạo và chỉnh sửa biên bản họp."
    );
  }
  return project;
}

export async function assertMinutesConfigWriteAccess(
  actor: AuthContext,
  projectId: string,
  tx: Prisma.TransactionClient = prisma
): Promise<AccessibleMinutesProject> {
  assertPermission(actor, PERMISSIONS.MEETING_READ);
  const project = await assertProjectReadAccess(actor, projectId, tx);
  if (project.status === ProjectStatus.ARCHIVED) {
    throw conflictError(
      "PROJECT_ARCHIVED",
      "Project đang ở trạng thái ARCHIVED và bị khóa chỉnh sửa cấu hình biên bản."
    );
  }
  if (!canActorEditMinutesConfig(actor, project)) {
    throw forbiddenError(
      "Chỉ Admin hoặc Project Leader mới có quyền chỉnh sửa cấu hình biên bản họp."
    );
  }
  return project;
}

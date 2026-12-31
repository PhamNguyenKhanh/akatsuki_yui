import "server-only";
import { ProjectMemberRole } from "@prisma/client";
import { badRequestError, notFoundError } from "@/lib/errors";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import {
  assertProjectReadAccess,
  isWorkspaceAdmin,
  parseProjectId,
} from "@/modules/authorization/project-access";
import {
  computeMemberContributionReport,
  type ContributionViewScope,
  type MemberContributionReportDTO,
  type MemberContributionRowDTO,
  type MembershipStatus,
} from "@/modules/reports/member-contribution.calculator";
import { memberContributionRepository } from "@/modules/reports/member-contribution.repository";
import {
  memberContributionQuerySchema,
  resolveAnalyticsDateWindow,
} from "@/modules/reports/report.schema";
import type { AuthContext } from "@/types/auth";

export {
  computeMemberContributionReport,
  type ContributionViewScope,
  type MemberContributionReportDTO,
  type MemberContributionRowDTO,
  type MembershipStatus,
};

/**
 * Loads and computes Member Contribution Report with DEC-052 MEMBER SELF_ONLY isolation
 * and DEC-050 departed member support.
 */
export async function getMemberContributionReportService(
  actor: AuthContext,
  projectId: string,
  rawQuery: Record<string, unknown> = {},
  referenceNow: Date = new Date()
): Promise<MemberContributionReportDTO> {
  assertPermission(actor, PERMISSIONS.REPORT_READ);
  const validProjectId = parseProjectId(projectId);

  const parsedQuery = memberContributionQuerySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    throw badRequestError(
      "Tham số lọc báo cáo đóng góp thành viên không hợp lệ.",
      parsedQuery.error.issues.map((issue) => ({
        field: issue.path.join(".") || "query",
        message: issue.message,
      }))
    );
  }

  const accessProject = await assertProjectReadAccess(actor, validProjectId);
  const meta = await memberContributionRepository.findProjectMetaForMembers(validProjectId);
  if (!meta) {
    throw notFoundError("Không tìm thấy Project yêu cầu.");
  }

  const canViewAllMembers =
    isWorkspaceAdmin(actor) ||
    accessProject.leaderId === actor.userId ||
    accessProject.instructorId === actor.userId ||
    accessProject.members.some(
      (m) =>
        m.projectRole === ProjectMemberRole.LEADER || m.projectRole === ProjectMemberRole.INSTRUCTOR
    );

  const viewScope: ContributionViewScope = canViewAllMembers ? "ALL_MEMBERS" : "SELF_ONLY";

  const window = resolveAnalyticsDateWindow(
    {
      preset: parsedQuery.data.preset,
      from: parsedQuery.data.from,
      to: parsedQuery.data.to,
    },
    {
      startDate: meta.project.startDate,
      createdAt: meta.project.createdAt,
      earliestTaskCreatedAt: meta.earliestTaskCreatedAt,
    },
    referenceNow
  );

  const source = await memberContributionRepository.loadMemberContributionSource({
    project: meta.project,
    earliestTaskCreatedAt: meta.earliestTaskCreatedAt,
    fromUtc: window.fromUtc,
    toUtc: window.toUtc,
  });

  return computeMemberContributionReport(source, window, {
    viewScope,
    viewerUserId: actor.userId,
    includeRemoved: parsedQuery.data.includeRemoved,
    referenceNow,
  });
}

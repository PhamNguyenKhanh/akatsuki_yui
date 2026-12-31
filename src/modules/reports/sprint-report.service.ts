import "server-only";
import { notFoundError } from "@/lib/errors";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import { assertProjectReadAccess, parseProjectId } from "@/modules/authorization/project-access";
import {
  computeProjectSprintReport,
  type ProjectSprintReportDTO,
  type ReconstructionConfidence,
  type SprintMetricBucketDTO,
  type SprintReportItemDTO,
  type SprintScopeEventBucketDTO,
} from "@/modules/reports/sprint-report.calculator";
import { sprintReportRepository } from "@/modules/reports/sprint-report.repository";
import type { AuthContext } from "@/types/auth";

export {
  computeProjectSprintReport,
  type ProjectSprintReportDTO,
  type ReconstructionConfidence,
  type SprintMetricBucketDTO,
  type SprintReportItemDTO,
  type SprintScopeEventBucketDTO,
};

/**
 * Loads and computes Project Sprint Analytics & 6-metric commitment/rollover report (`DEC-058`).
 */
export async function getProjectSprintReportService(
  actor: AuthContext,
  projectId: string
): Promise<ProjectSprintReportDTO> {
  assertPermission(actor, PERMISSIONS.REPORT_READ);
  const validProjectId = parseProjectId(projectId);
  await assertProjectReadAccess(actor, validProjectId);

  const source = await sprintReportRepository.findProjectSprintReportSource(validProjectId);
  if (!source) {
    throw notFoundError("Không tìm thấy Project yêu cầu.");
  }

  return computeProjectSprintReport(source, new Date());
}

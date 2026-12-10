import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type { UpdateWeeklyReportInput } from "@/modules/reports/weekly-report.schema";
import {
  deleteProjectWeeklyReportService,
  updateProjectWeeklyReportService,
} from "@/modules/reports/weekly-report.service";

type RouteContext = {
  params: Promise<{ projectId: string; reportId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const { projectId, reportId } = await context.params;
    const body = (await parseJsonBody(request)) as UpdateWeeklyReportInput;
    const updated = await updateProjectWeeklyReportService(actor, projectId, reportId, body);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error, {
      route: "PATCH /api/v1/projects/[projectId]/reports/weekly/[reportId]",
    });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const { projectId, reportId } = await context.params;
    const result = await deleteProjectWeeklyReportService(actor, projectId, reportId);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error, {
      route: "DELETE /api/v1/projects/[projectId]/reports/weekly/[reportId]",
    });
  }
}

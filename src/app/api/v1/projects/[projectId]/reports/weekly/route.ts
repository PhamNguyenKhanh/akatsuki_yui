import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { isWorkspaceAdmin } from "@/modules/projects/project.access";
import type { SaveWeeklyReportInput } from "@/modules/reports/weekly-report.schema";
import {
  generateWeeklyReportPreviewService,
  listProjectWeeklyReportsService,
  saveProjectWeeklyReportService,
} from "@/modules/reports/weekly-report.service";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    const { projectId } = await context.params;
    const { searchParams } = new URL(request.url);

    const from = searchParams.get("from")?.trim();
    const to = searchParams.get("to")?.trim();
    const isGenerateRequest =
      searchParams.get("mode") === "generate" || Boolean(from) || Boolean(to);

    if (isGenerateRequest) {
      await enforceApiWriteRateLimit(actor.userId);
      const preview = await generateWeeklyReportPreviewService(actor, projectId, {
        from,
        to,
        baseBranch: searchParams.get("baseBranch") ?? "dev",
        excludePromotionMerges: searchParams.get("excludePromotionMerges") ?? "true",
      });
      return apiSuccess(preview);
    }

    const items = await listProjectWeeklyReportsService(actor, projectId);
    return apiSuccess({
      items,
      isAdmin: isWorkspaceAdmin(actor),
    });
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/projects/[projectId]/reports/weekly" });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const { projectId } = await context.params;
    const body = (await parseJsonBody(request)) as SaveWeeklyReportInput;
    const saved = await saveProjectWeeklyReportService(actor, projectId, body);
    return apiSuccess(saved, { status: 201 });
  } catch (error) {
    return apiError(error, { route: "POST /api/v1/projects/[projectId]/reports/weekly" });
  }
}

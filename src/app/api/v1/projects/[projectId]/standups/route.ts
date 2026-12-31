import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import {
  getProjectDailyStandupsService,
  upsertDailyStandupService,
} from "@/modules/standups/standup.service";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    const { projectId } = await context.params;
    const { searchParams } = new URL(request.url);
    const dateYmd = searchParams.get("date");
    const data = await getProjectDailyStandupsService(actor, projectId, dateYmd);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/projects/[projectId]/standups" });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const { projectId } = await context.params;
    const body = await parseJsonBody(request);
    const saved = await upsertDailyStandupService(actor, projectId, body);
    return apiSuccess(saved, { status: 201 });
  } catch (error) {
    return apiError(error, { route: "POST /api/v1/projects/[projectId]/standups" });
  }
}

import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type { CreateKudosInput } from "@/modules/gamification/gamification.schema";
import {
  listProjectKudosService,
  sendProjectKudosService,
} from "@/modules/gamification/gamification.service";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    const { projectId } = await context.params;
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? Number.parseInt(limitParam, 10) : 20;
    const items = await listProjectKudosService(
      actor,
      projectId,
      Number.isFinite(limit) ? limit : 20
    );
    return apiSuccess({ items });
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/projects/[projectId]/kudos" });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const { projectId } = await context.params;
    const body = (await parseJsonBody(request)) as CreateKudosInput;
    const created = await sendProjectKudosService(actor, projectId, body);
    return apiSuccess(created, { status: 201 });
  } catch (error) {
    return apiError(error, { route: "POST /api/v1/projects/[projectId]/kudos" });
  }
}

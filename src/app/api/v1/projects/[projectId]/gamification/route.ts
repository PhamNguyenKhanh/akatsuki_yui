import { apiError, apiSuccess } from "@/lib/api-response";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import {
  getProjectGamificationOverviewService,
  getSprintWrappedService,
} from "@/modules/gamification/gamification.service";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    const { projectId } = await context.params;
    const { searchParams } = new URL(request.url);
    const sprintId = searchParams.get("sprintId")?.trim();

    if (sprintId) {
      const wrapped = await getSprintWrappedService(actor, projectId, sprintId);
      return apiSuccess(wrapped);
    }

    const overview = await getProjectGamificationOverviewService(actor, projectId);
    return apiSuccess(overview);
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/projects/[projectId]/gamification" });
  }
}

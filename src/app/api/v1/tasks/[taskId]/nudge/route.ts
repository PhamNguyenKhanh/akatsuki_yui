import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { nudgeTaskService } from "@/modules/tasks/task-nudge.service";

type RouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const { taskId } = await context.params;
    const result = await nudgeTaskService(actor, taskId);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error, { route: "POST /api/v1/tasks/[taskId]/nudge" });
  }
}

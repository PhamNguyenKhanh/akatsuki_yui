import { apiError, apiSuccess } from "@/lib/api-response";
import { parseOptionalJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { pingUserPresenceService } from "@/modules/presence/presence.service";

export async function POST(request: Request) {
  try {
    const actor = await requireActiveUser();
    const body = await parseOptionalJsonBody(request, {});
    const result = await pingUserPresenceService(actor, body);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error, { route: "POST /api/v1/presence/ping" });
  }
}

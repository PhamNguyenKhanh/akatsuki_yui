import { apiError, apiSuccess } from "@/lib/api-response";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { parseJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type { EquipBadgeInput } from "@/modules/gamification/gamification.schema";
import { updateEquippedBadgeService } from "@/modules/gamification/gamification.service";

export async function PATCH(request: Request) {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const body = (await parseJsonBody(request)) as EquipBadgeInput;
    const updated = await updateEquippedBadgeService(actor, body);
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error, { route: "PATCH /api/v1/profile/equipped-badge" });
  }
}

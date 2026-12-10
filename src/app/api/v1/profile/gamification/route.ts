import { apiError, apiSuccess } from "@/lib/api-response";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { getMyGamificationProfileService } from "@/modules/gamification/gamification.service";

export async function GET() {
  try {
    const actor = await requireActiveUser();
    const profile = await getMyGamificationProfileService(actor);
    return apiSuccess(profile);
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/profile/gamification" });
  }
}

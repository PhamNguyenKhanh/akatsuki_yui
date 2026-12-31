import type { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { getAdminPresenceOverviewService } from "@/modules/presence/presence.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActiveUser();
    const userId = request.nextUrl.searchParams.get("userId") ?? undefined;
    const data = await getAdminPresenceOverviewService(actor, userId);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/admin/presence" });
  }
}

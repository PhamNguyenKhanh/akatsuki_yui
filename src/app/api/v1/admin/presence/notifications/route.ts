import type { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/api-response";
import { parseOptionalJsonBody } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import {
  listAdminPresenceNotificationsService,
  markAdminPresenceNotificationReadService,
  markAllAdminPresenceNotificationsReadService,
} from "@/modules/presence/presence.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActiveUser();
    const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "30");
    const limit = Number.isFinite(rawLimit) ? rawLimit : 30;
    const data = await listAdminPresenceNotificationsService(actor, limit);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/admin/presence/notifications" });
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireActiveUser();
    const body = (await parseOptionalJsonBody(request, {})) as {
      notificationId?: string;
      markAll?: boolean;
    };

    if (body?.notificationId) {
      const data = await markAdminPresenceNotificationReadService(actor, body.notificationId);
      return apiSuccess(data);
    }

    const data = await markAllAdminPresenceNotificationsReadService(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error, { route: "PATCH /api/v1/admin/presence/notifications" });
  }
}

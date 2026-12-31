import { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { executeGlobalSearchService } from "@/modules/search/search.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActiveUser();
    const rawQuery = request.nextUrl.searchParams.get("q") ?? "";
    const result = await executeGlobalSearchService(actor, rawQuery);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/search" });
  }
}

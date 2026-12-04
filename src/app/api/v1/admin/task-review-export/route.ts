import { NextRequest, NextResponse } from "next/server";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/modules/authorization/require-auth";
import {
  exportTasksForReviewService,
  getTaskReviewExportSummaryService,
} from "@/modules/tasks/task-review-export.service";

function extractSearchParams(request: NextRequest): Record<string, string> {
  const params: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    params[key] = value;
  });
  return params;
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireAdmin();
    const params = extractSearchParams(request);

    if (params.mode === "summary") {
      const summary = await getTaskReviewExportSummaryService(actor, params);
      return apiSuccess(summary);
    }

    const result = await exportTasksForReviewService(actor, params);
    const shouldDownload = params.download === "true" || params.download === "1";

    if (shouldDownload) {
      const encodedFileName = encodeURIComponent(result.fileName);
      const asciiFallback = result.fileName.replace(/[^\x20-\x7E]/g, "_");

      return new NextResponse(result.content, {
        status: 200,
        headers: {
          "Content-Type": result.mimeType,
          "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedFileName}`,
          "Cache-Control": "no-store",
          "X-Export-Task-Count": String(result.taskCount),
        },
      });
    }

    return apiSuccess({
      fileName: result.fileName,
      format: result.format,
      mimeType: result.mimeType,
      status: result.status,
      taskCount: result.taskCount,
      exportedAt: result.exportedAt,
      content: result.content,
    });
  } catch (error) {
    return apiError(error, { route: "GET /api/v1/admin/task-review-export" });
  }
}

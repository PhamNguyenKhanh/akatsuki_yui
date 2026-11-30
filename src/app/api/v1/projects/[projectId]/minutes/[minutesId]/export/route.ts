import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-response";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { generateMeetingMinutesDocxBuffer } from "@/modules/minutes/minutes.docx";
import { sanitizeMinutesFileName } from "@/modules/minutes/minutes.matcher";
import { getMeetingMinutesForExportService } from "@/modules/minutes/minutes.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string; minutesId: string }> }
) {
  try {
    const actor = await requireActiveUser();
    const { projectId, minutesId } = await context.params;
    const minutes = await getMeetingMinutesForExportService(actor, projectId, minutesId);
    const buffer = await generateMeetingMinutesDocxBuffer(minutes);

    const safeBase = sanitizeMinutesFileName(minutes.fileName || minutes.title);
    const encodedFileName = encodeURIComponent(`${safeBase}.docx`);
    const asciiFallback = `${safeBase.replace(/[^\x20-\x7E]/g, "_")}.docx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedFileName}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error, {
      route: "GET /api/v1/projects/[projectId]/minutes/[minutesId]/export",
    });
  }
}

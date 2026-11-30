import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Video } from "lucide-react";
import { ProjectMinutesClient } from "@/components/minutes/project-minutes-client";
import { ProjectStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { isAppError } from "@/lib/errors";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { requirePermissionOrRedirect } from "@/modules/authorization/require-auth";
import { getProjectMinutesBundleService } from "@/modules/minutes/minutes.service";
import type { ProjectDTO } from "@/modules/projects/project.repository";
import { getProjectDetailService } from "@/modules/projects/project.service";

export const metadata: Metadata = {
  title: "Biên bản họp",
};

type ProjectMinutesPageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProjectMinutesPage({
  params,
  searchParams,
}: ProjectMinutesPageProps) {
  const actor = await requirePermissionOrRedirect(PERMISSIONS.MEETING_READ);
  const { projectId } = await params;
  const resolvedSearchParams = await searchParams;
  const initialMeetingId =
    typeof resolvedSearchParams.meetingId === "string"
      ? resolvedSearchParams.meetingId
      : undefined;

  let project: ProjectDTO;
  try {
    project = await getProjectDetailService(actor, projectId);
  } catch (error) {
    if (isAppError(error)) {
      if (error.code === "FORBIDDEN") redirect("/access-denied?reason=forbidden");
      if (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR") notFound();
    }
    throw error;
  }

  const bundle = await getProjectMinutesBundleService(actor, project.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Biên bản họp · {project.name}
            </h1>
            <ProjectStatusBadge status={project.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            Tạo, lưu trữ và xuất file Word (.docx) biên bản hướng dẫn đồ án theo mẫu chuẩn.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${project.id}/meetings`}>
              <Video className="h-4 w-4" />
              <span>Cuộc họp (Meet)</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${project.id}`}>
              <ArrowLeft className="h-4 w-4" />
              <span>Tổng quan Project</span>
            </Link>
          </Button>
        </div>
      </div>

      <ProjectMinutesClient bundle={bundle} initialMeetingId={initialMeetingId} />
    </div>
  );
}

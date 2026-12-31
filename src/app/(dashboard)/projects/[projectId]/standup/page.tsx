import { notFound, redirect } from "next/navigation";
import { ProjectStandupClient } from "@/components/standups/project-standup-client";
import { AppError } from "@/lib/errors";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { hasPermission } from "@/modules/authorization/policy.service";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { getProjectDailyStandupsService } from "@/modules/standups/standup.service";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ date?: string }>;
};

export default async function ProjectStandupPage({ params, searchParams }: PageProps) {
  const actor = await requireActiveUser();
  if (!hasPermission(actor, PERMISSIONS.PROJECT_READ)) {
    redirect("/access-denied");
  }

  const { projectId } = await params;
  const { date } = await searchParams;

  let data: Awaited<ReturnType<typeof getProjectDailyStandupsService>>;
  try {
    data = await getProjectDailyStandupsService(actor, projectId, date ?? null);
  } catch (error) {
    if (error instanceof AppError) {
      if (error.statusCode === 404) notFound();
      if (error.statusCode === 403) redirect("/access-denied");
    }
    throw error;
  }

  return <ProjectStandupClient initialData={data} />;
}

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProjectDependencyGraphClient } from "@/components/tasks/project-dependency-graph-client";
import { AppError } from "@/lib/errors";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { hasPermission } from "@/modules/authorization/policy.service";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import { getProjectDependencyGraphService } from "@/modules/tasks/dependency-graph.service";

export const metadata: Metadata = {
  title: "Sơ đồ Phụ thuộc (DAG)",
};

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ sprintId?: string }>;
};

export default async function ProjectDependenciesPage({ params, searchParams }: PageProps) {
  const actor = await requireActiveUser();
  if (!hasPermission(actor, PERMISSIONS.TASK_READ)) {
    redirect("/access-denied");
  }

  const { projectId } = await params;
  const { sprintId } = await searchParams;

  let data: Awaited<ReturnType<typeof getProjectDependencyGraphService>>;
  try {
    data = await getProjectDependencyGraphService(actor, projectId, sprintId ?? null);
  } catch (error) {
    if (error instanceof AppError) {
      if (error.statusCode === 404) notFound();
      if (error.statusCode === 403) redirect("/access-denied");
    }
    throw error;
  }

  return <ProjectDependencyGraphClient initialData={data} />;
}

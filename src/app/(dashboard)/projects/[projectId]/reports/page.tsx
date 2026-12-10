import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProjectReportsClient } from "@/components/reports/project-reports-client";
import { isAppError } from "@/lib/errors";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { requirePermissionOrRedirect } from "@/modules/authorization/require-auth";
import { loadProjectReportsPageBundle } from "@/modules/reports/project-reports-loader";

export const metadata: Metadata = {
  title: "Báo cáo Project | Akatsuki Yui",
};

interface ProjectReportsPageProps {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function ProjectReportsPage({
  params,
  searchParams,
}: ProjectReportsPageProps) {
  const actor = await requirePermissionOrRedirect(PERMISSIONS.REPORT_READ);
  const [{ projectId }, resolvedSearch] = await Promise.all([params, searchParams]);
  const initialTab =
    resolvedSearch.tab === "weekly" ||
    resolvedSearch.tab === "wrapped" ||
    resolvedSearch.tab === "sprints" ||
    resolvedSearch.tab === "members" ||
    resolvedSearch.tab === "workload"
      ? resolvedSearch.tab
      : "overview";

  let bundle;
  try {
    bundle = await loadProjectReportsPageBundle(actor, projectId);
  } catch (error) {
    if (isAppError(error)) {
      if (error.code === "FORBIDDEN") redirect("/access-denied?reason=forbidden");
      if (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR") notFound();
    }
    throw error;
  }

  return (
    <ProjectReportsClient
      key={bundle.initialAnalytics.projectId}
      {...bundle}
      initialTab={initialTab}
      switcherMode="project-route"
    />
  );
}

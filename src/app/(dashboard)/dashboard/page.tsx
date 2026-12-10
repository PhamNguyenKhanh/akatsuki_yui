import type { Metadata } from "next";
import { OperationalDashboardClient } from "@/components/dashboard/operational-dashboard-client";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { hasPermission } from "@/modules/authorization/policy.service";
import { requireActiveUserOrRedirect } from "@/modules/authorization/require-auth";
import { getOperationalDashboardService } from "@/modules/dashboard/dashboard.service";
import { getMyDayFocusService } from "@/modules/dashboard/my-day-focus.service";
import { getProjectGamificationOverviewService } from "@/modules/gamification/gamification.service";

export const metadata: Metadata = {
  title: "Dashboard | Akatsuki Yui",
};

interface DashboardPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const actor = await requireActiveUserOrRedirect();
  const resolvedSearchParams = await searchParams;
  const requestedProjectId =
    typeof resolvedSearchParams.projectId === "string" &&
    resolvedSearchParams.projectId.trim().length > 0
      ? resolvedSearchParams.projectId.trim()
      : undefined;

  const [dashboard, myFocus] = await Promise.all([
    getOperationalDashboardService(
      actor,
      requestedProjectId ? { projectId: requestedProjectId } : {}
    ).catch(() => getOperationalDashboardService(actor, {})),
    getMyDayFocusService(actor),
  ]);

  const gamificationOverview =
    dashboard.selectedProject && hasPermission(actor, PERMISSIONS.PROJECT_READ)
      ? await getProjectGamificationOverviewService(actor, dashboard.selectedProject.id).catch(
          () => null
        )
      : null;

  return (
    <OperationalDashboardClient
      actorName={actor.fullName}
      actorEmail={actor.email}
      actorRoles={actor.roles}
      permissionCount={actor.permissions.length}
      dashboard={dashboard}
      myFocus={myFocus}
      gamificationOverview={gamificationOverview}
    />
  );
}

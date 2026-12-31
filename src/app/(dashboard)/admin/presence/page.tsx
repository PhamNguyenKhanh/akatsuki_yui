import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPresenceClient } from "@/components/presence/admin-presence-client";
import { requireActiveUserOrRedirect } from "@/modules/authorization/require-auth";
import { isWorkspaceAdmin } from "@/modules/projects/project.access";
import { getAdminPresenceOverviewService } from "@/modules/presence/presence.service";

export const metadata: Metadata = {
  title: "Trực tuyến & Hoạt động",
};

type AdminPresencePageProps = {
  searchParams: Promise<{ userId?: string | string[] }>;
};

export default async function AdminPresencePage({ searchParams }: AdminPresencePageProps) {
  const actor = await requireActiveUserOrRedirect();
  if (!isWorkspaceAdmin(actor)) {
    redirect("/access-denied?reason=forbidden");
  }

  const resolved = await searchParams;
  const rawUserId = Array.isArray(resolved.userId) ? resolved.userId[0] : resolved.userId;
  const overview = await getAdminPresenceOverviewService(actor, rawUserId);

  return <AdminPresenceClient initialData={overview} />;
}

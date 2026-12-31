"use client";

import Link from "next/link";
import { Activity, ArrowRight, Clock, KeyRound, ListChecks, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateTimeVi } from "@/lib/timezone";
import type { OperationalDashboardDTO } from "@/modules/dashboard/dashboard.service";

interface DashboardActivitySectionProps {
  actorRoles: string[];
  permissions: OperationalDashboardDTO["permissions"];
  selectedProject: OperationalDashboardDTO["selectedProject"];
  recentActivity: OperationalDashboardDTO["recentActivity"];
  workspaceProjectSummary: OperationalDashboardDTO["workspaceProjectSummary"];
  accountSummary: OperationalDashboardDTO["accountSummary"];
}

export function DashboardActivitySection({
  actorRoles,
  permissions,
  selectedProject,
  recentActivity,
  workspaceProjectSummary,
  accountSummary,
}: DashboardActivitySectionProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {permissions.canReadActivity && selectedProject && recentActivity && (
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-primary" />
                Hoạt động gần đây ({recentActivity.items.length})
              </CardTitle>
              <CardDescription>
                {recentActivity.isMemberRestricted
                  ? "Chỉ hiển thị hoạt động của bạn và các Task bạn tham gia trong Project."
                  : ` `}
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/activity?projectId=${selectedProject.id}`}>
                Xem toàn bộ
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentActivity.items.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Chưa có hoạt động nào được ghi nhận trong Project này.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {recentActivity.items.map((item) => (
                  <div
                    key={item.cursorKey}
                    className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {item.source === "TASK" ? "Task" : "Workspace"}
                        </Badge>
                        {item.targetUrl ? (
                          <Link
                            href={item.targetUrl}
                            className="truncate text-sm font-medium text-slate-900 hover:text-primary hover:underline"
                          >
                            {item.summary}
                          </Link>
                        ) : (
                          <span className="truncate text-sm font-medium text-slate-900">
                            {item.summary}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.actor ? item.actor.fullName : "Hệ thống"} · {item.action}
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatHcmDateTimeVi(item.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Governance & Workspace Summary Widgets */}
      <div className="space-y-4">
        {permissions.canReadProjects &&
          workspaceProjectSummary &&
          !actorRoles.includes("MEMBER") && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ListChecks className="h-4 w-4 text-primary" />
                  Tổng quan Workspace ({workspaceProjectSummary.total})
                </CardTitle>
                <CardDescription>
                  {workspaceProjectSummary.activeCount} ACTIVE ·{" "}
                  {workspaceProjectSummary.createdCount} mới tạo ·{" "}
                  {workspaceProjectSummary.archivedCount} Archived
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/projects">Quản lý Project</Link>
                </Button>
                {permissions.canReadReports && (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/reports">Báo cáo &amp; Phân tích</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

        {(permissions.canReadAccounts || permissions.canManageRoles) && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Shield className="h-4 w-4 text-primary" />
                Quản trị hệ thống
              </CardTitle>
              {accountSummary && (
                <CardDescription>
                  {accountSummary.activeAccounts}/{accountSummary.totalAccounts} tài khoản hoạt động
                  · {accountSummary.pendingAccounts} chờ duyệt
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {permissions.canReadAccounts && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/users">
                    <Users className="h-4 w-4" />
                    Tài khoản
                  </Link>
                </Button>
              )}
              {permissions.canManageRoles && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/roles">
                    <KeyRound className="h-4 w-4" />
                    Ma trận RBAC
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

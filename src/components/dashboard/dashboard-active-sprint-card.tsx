"use client";

import Link from "next/link";
import { AlertTriangle, Gauge } from "lucide-react";
import { SprintStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateVi } from "@/lib/timezone";
import type { OperationalDashboardDTO } from "@/modules/dashboard/dashboard.service";

interface DashboardActiveSprintCardProps {
  selectedProject: NonNullable<OperationalDashboardDTO["selectedProject"]>;
  activeSprints: OperationalDashboardDTO["activeSprints"];
  displayedSprints: OperationalDashboardDTO["activeSprints"];
}

export function DashboardActiveSprintCard({
  selectedProject,
  activeSprints,
  displayedSprints,
}: DashboardActiveSprintCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Gauge className="h-4 w-4 text-primary" />
            Tiến độ Sprint
            {activeSprints.length > 1 && (
              <Badge variant="secondary" className="text-xs">
                {activeSprints.length} đang chạy
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {activeSprints.length > 1
              ? `Các Sprint đang chạy song song của Project ${selectedProject.name}`
              : `Sprint trọng tâm của Project ${selectedProject.name}`}
          </CardDescription>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/projects/${selectedProject.id}/sprints`}>Danh sách Sprint</Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {displayedSprints.length > 0 ? (
          displayedSprints.map((sprintItem) => (
            <div key={sprintItem.id} className="space-y-3 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/projects/${selectedProject.id}/sprints/${sprintItem.id}`}
                  className="font-semibold text-slate-900 hover:text-primary hover:underline"
                >
                  {sprintItem.name}
                </Link>
                <SprintStatusBadge status={sprintItem.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                {formatHcmDateVi(sprintItem.startDate)} → {formatHcmDateVi(sprintItem.endDate)} ·{" "}
                {sprintItem.taskStats.doneCount}/{sprintItem.taskStats.totalTasks} Task DONE
              </p>
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium">
                  <span>Hoàn thành Sprint</span>
                  <span>{sprintItem.taskStats.progressPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, sprintItem.taskStats.progressPercent))}%`,
                    }}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span>In Progress: {sprintItem.taskStats.inProgressCount}</span>
                <span>Review: {sprintItem.taskStats.reviewCount}</span>
                {sprintItem.taskStats.overdueCount > 0 && (
                  <span className="flex items-center gap-1 font-medium text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Quá hạn: {sprintItem.taskStats.overdueCount}
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Project hiện chưa có Sprint nào được khởi tạo.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

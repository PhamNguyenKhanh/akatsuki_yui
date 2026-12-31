"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, CalendarClock, CheckCircle2 } from "lucide-react";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { ProjectStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateVi } from "@/lib/timezone";
import { formatDashboardZaloSummary } from "@/lib/zalo-summary";
import type { OperationalDashboardDTO } from "@/modules/dashboard/dashboard.service";

export function getTimelineStateDescription(
  timeline: NonNullable<OperationalDashboardDTO["timelineProgress"]>
): string {
  if (!timeline.hasTimelineDates || timeline.state === "NO_DATES") {
    return "Chưa thiết lập ngày bắt đầu / kết thúc cho Project này.";
  }
  switch (timeline.state) {
    case "NOT_STARTED":
      return `Chưa đến ngày bắt đầu (${formatHcmDateVi(timeline.startDate!)} → ${formatHcmDateVi(timeline.endDate!)})`;
    case "PAST_END_DATE":
      return `Đã qua mốc kết thúc ${formatHcmDateVi(timeline.endDate!)} (+${timeline.overdueDays} ngày)`;
    case "IN_WINDOW":
      return `${timeline.elapsedDays}/${timeline.totalDays} ngày (${formatHcmDateVi(timeline.startDate!)} → ${formatHcmDateVi(timeline.endDate!)})`;
  }
}

interface DashboardKpiGridProps {
  selectedProject: NonNullable<OperationalDashboardDTO["selectedProject"]>;
  permissions: OperationalDashboardDTO["permissions"];
  taskSummary: OperationalDashboardDTO["taskSummary"];
  timelineProgress: OperationalDashboardDTO["timelineProgress"];
  displayedSprints: OperationalDashboardDTO["activeSprints"];
}

export function DashboardKpiGrid({
  selectedProject,
  permissions,
  taskSummary,
  timelineProgress,
  displayedSprints,
}: DashboardKpiGridProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-xl">{selectedProject.name}</CardTitle>
            <ProjectStatusBadge status={selectedProject.status} />
          </div>
          <CardDescription>
            Leader: <strong>{selectedProject.leaderName}</strong> ·{" "}
            {selectedProject.activeMemberCount} thành viên đang tham gia
            {selectedProject.startDate && selectedProject.endDate
              ? ` · ${formatHcmDateVi(selectedProject.startDate)} – ${formatHcmDateVi(selectedProject.endDate)}`
              : ""}
          </CardDescription>
        </div>

        <div className="flex flex-wrap gap-2">
          <CopyZaloButton
            getText={() =>
              formatDashboardZaloSummary({
                projectName: selectedProject.name,
                leaderName: selectedProject.leaderName,
                activeMemberCount: selectedProject.activeMemberCount,
                taskSummary: permissions.canReadTasks ? taskSummary : null,
                timelineText: timelineProgress
                  ? getTimelineStateDescription(timelineProgress)
                  : null,
                sprints: permissions.canReadSprints
                  ? displayedSprints.map((s) => ({
                      name: s.name,
                      doneCount: s.taskStats.doneCount,
                      totalTasks: s.taskStats.totalTasks,
                      progressPercent: s.taskStats.progressPercent,
                      reviewCount: s.taskStats.reviewCount,
                      overdueCount: s.taskStats.overdueCount,
                    }))
                  : [],
                dashboardUrl:
                  typeof window !== "undefined"
                    ? `${window.location.origin}/dashboard?projectId=${encodeURIComponent(selectedProject.id)}`
                    : undefined,
              })
            }
            successMessage={`Đã copy báo cáo nhanh "${selectedProject.name}" chuẩn Zalo.`}
          />
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${selectedProject.id}`}>
              Chi tiết Project
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          {permissions.canReadTasks && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/projects/${selectedProject.id}/kanban`}>Kanban Board</Link>
            </Button>
          )}
          {permissions.canReadReports && (
            <Button asChild size="sm">
              <Link href={`/projects/${selectedProject.id}/reports`}>
                <BarChart3 className="h-4 w-4" />
                Phân tích chi tiết
              </Link>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Task KPI Cards (gated by task.read) */}
        {permissions.canReadTasks && taskSummary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="text-xs font-medium text-muted-foreground">Tổng Task</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{taskSummary.totalTasks}</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="text-xs font-medium text-emerald-700">Hoàn thành (Done)</p>
              <p className="mt-1 text-2xl font-bold text-emerald-900">{taskSummary.doneCount}</p>
            </div>
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3">
              <p className="text-xs font-medium text-sky-700">Đang làm (In Progress)</p>
              <p className="mt-1 text-2xl font-bold text-sky-900">{taskSummary.inProgressCount}</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <p className="text-xs font-medium text-amber-700">Chờ Review</p>
              <p className="mt-1 text-2xl font-bold text-amber-900">{taskSummary.reviewCount}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-xs font-medium text-slate-600">To Do</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">{taskSummary.todoCount}</p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50/70 p-3">
              <p className="text-xs font-medium text-red-700">Quá hạn (Overdue)</p>
              <p className="mt-1 text-2xl font-bold text-red-900">{taskSummary.overdueCount}</p>
            </div>
          </div>
        )}

        {/* Two Strictly Separated Progress Bars (DEC-051) */}
        <div className="grid gap-4 md:grid-cols-2">
          {permissions.canReadTasks && taskSummary && (
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Tiến độ hoàn thành công việc (Task Work Progress)
                </span>
                <span className="font-bold text-emerald-700">
                  {taskSummary.workProgressPercent}% ({taskSummary.doneCount}/
                  {taskSummary.totalTasks})
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-label="Tiến độ hoàn thành Task"
                aria-valuenow={taskSummary.workProgressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, taskSummary.workProgressPercent))}%`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Tính theo số Task ở trạng thái DONE trên tổng số Task của Project.
              </p>
            </div>
          )}

          {timelineProgress && (
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <CalendarClock className="h-4 w-4 text-indigo-600" />
                  Tiến độ thời gian Project (Project Timeline)
                </span>
                <span className="font-bold text-indigo-700">
                  {timelineProgress.progressPercent !== null
                    ? `${timelineProgress.progressPercent}%`
                    : "Chưa có lịch"}
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-label="Tiến độ thời gian Project"
                aria-valuenow={timelineProgress.progressPercent ?? 0}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    timelineProgress.state === "PAST_END_DATE" ? "bg-amber-500" : "bg-indigo-600"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(0, timelineProgress.progressPercent ?? 0))}%`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {getTimelineStateDescription(timelineProgress)}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

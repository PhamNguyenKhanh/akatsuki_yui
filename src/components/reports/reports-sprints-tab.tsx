"use client";

import * as React from "react";
import Link from "next/link";
import { SprintStatus } from "@prisma/client";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HorizontalBreakdownBars } from "@/components/reports/svg-charts";
import { SprintStatusBadge } from "@/components/shared/status-badge";
import { SprintBurndownChart } from "@/components/sprints/sprint-burndown-chart";
import { formatHcmDateVi } from "@/lib/timezone";
import type { ProjectSprintReportDTO } from "@/modules/reports/sprint-report.service";
import type { SprintAnalyticsDTO } from "@/modules/sprints/sprint-analytics.service";

interface ReportsSprintsTabProps {
  projectId: string;
  sprintReport: ProjectSprintReportDTO;
  canReadSprints: boolean;
  selectedSprintIdForBurndown: string;
  burndownData: SprintAnalyticsDTO | null;
  burndownLoading: boolean;
  onSelectSprintBurndown: (nextSprintId: string) => void;
}

export function ReportsSprintsTab({
  projectId,
  sprintReport,
  canReadSprints,
  selectedSprintIdForBurndown,
  burndownData,
  burndownLoading,
  onSelectSprintBurndown,
}: ReportsSprintsTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Tổng Sprint</p>
            <p className="mt-1 text-2xl font-bold">{sprintReport.totalSprints}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Đã hoàn thành</p>
            <p className="mt-1 text-2xl font-bold">{sprintReport.completedSprints}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Tỷ lệ hoàn thành TB</p>
            <p className="mt-1 text-2xl font-bold">{sprintReport.averageCompletionRatePercent}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Tổng Task Rollover</p>
            <p className="mt-1 text-2xl font-bold">{sprintReport.totalRolledOverTasks}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            So sánh Tỷ lệ hoàn thành &amp; Cam kết 6 chỉ số Sprint
          </CardTitle>
          <CardDescription>
            Tái dựng từ TaskHistory &amp; ActivityLog (không dùng snapshot table); estimate của
            Sprint đã đóng được đóng băng chống chỉnh sửa sau đó.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <HorizontalBreakdownBars
            items={sprintReport.sprints.map((s) => ({
              key: s.sprintId,
              label: `${s.name} (${formatHcmDateVi(s.startDate)} – ${formatHcmDateVi(s.endDate)})`,
              value: s.completedTasks.completionRatePercent,
              maxValue: 100,
              displayValue: `${s.completedTasks.completionRatePercent}% (${s.completedTasks.taskCount}/${s.finalScopeTaskCount} Task)`,
              sublabel: s.isBaselineAvailable
                ? `Baseline: ${s.baselineCommitment.taskCount} Task (${s.baselineCommitment.estimateHours}h) · Coverage: ${s.estimateCoveragePercent}%`
                : `Chưa kích hoạt (Kế hoạch hiện có: ${s.plannedTaskCount} Task)`,
              colorClass: "bg-emerald-600",
            }))}
            emptyMessage="Project chưa có Sprint nào."
          />

          {sprintReport.sprints.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sprint</TableHead>
                    <TableHead className="text-right">Baseline</TableHead>
                    <TableHead className="text-right">Thêm (+)</TableHead>
                    <TableHead className="text-right">Gỡ (-)</TableHead>
                    <TableHead className="text-right">Hoàn thành</TableHead>
                    <TableHead className="text-right">Về Backlog</TableHead>
                    <TableHead className="text-right">Sang Sprint</TableHead>
                    <TableHead className="text-right">Độ tin cậy &amp; Coverage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sprintReport.sprints.map((s) => (
                    <TableRow key={s.sprintId}>
                      <TableCell className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/projects/${projectId}/sprints/${s.sprintId}`}
                            className="font-semibold text-slate-900 hover:text-primary hover:underline"
                          >
                            {s.name}
                          </Link>
                          <SprintStatusBadge status={s.status as SprintStatus} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatHcmDateVi(s.startDate)} → {formatHcmDateVi(s.endDate)}
                        </p>
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        <span className="font-semibold">{s.baselineCommitment.taskCount}</span> Task
                        <br />
                        <span className="text-muted-foreground">
                          {s.baselineCommitment.estimateHours}h
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs text-sky-700">
                        +{s.scopeAdded.taskCount} Task
                        <br />+{s.scopeAdded.estimateHours}h
                      </TableCell>
                      <TableCell className="text-right text-xs text-amber-700">
                        -{s.scopeRemoved.taskCount} Task
                        <br />-{s.scopeRemoved.estimateHours}h
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        <span className="font-semibold text-emerald-700">
                          {s.completedTasks.taskCount} ({s.completedTasks.completionRatePercent}%)
                        </span>
                        <br />
                        <span className="text-muted-foreground">
                          {s.completedTasks.estimateHours}h
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {s.rolledOverToBacklog.taskCount} Task
                        <br />
                        <span className="text-muted-foreground">
                          {s.rolledOverToBacklog.estimateHours}h
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {s.rolledOverToSprint.taskCount} Task
                        <br />
                        <span className="text-muted-foreground">
                          {s.rolledOverToSprint.estimateHours}h
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        <Badge variant="outline">{s.reconstructionConfidence}</Badge>
                        <div className="mt-1 text-muted-foreground">
                          Est: {s.estimateCoveragePercent}%
                        </div>
                        {s.hasPostSprintEstimateEdits && (
                          <div className="mt-0.5 text-[10px] text-amber-700">
                            Đã khóa hậu Sprint
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {canReadSprints && sprintReport.sprints.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Burndown Chart chi tiết từng Sprint
            </h2>
            <div className="flex items-center gap-2">
              <Select value={selectedSprintIdForBurndown} onValueChange={onSelectSprintBurndown}>
                <SelectTrigger className="w-64" aria-label="Chọn Sprint xem Burndown">
                  <SelectValue placeholder="Chọn Sprint" />
                </SelectTrigger>
                <SelectContent>
                  {sprintReport.sprints.map((s) => (
                    <SelectItem key={s.sprintId} value={s.sprintId}>
                      {s.name} ({s.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {burndownLoading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
            </div>
          </div>
          {burndownData && <SprintBurndownChart analytics={burndownData} />}
        </div>
      )}
    </div>
  );
}

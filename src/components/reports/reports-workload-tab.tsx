"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HorizontalBreakdownBars, SvgStackedBarChart } from "@/components/reports/svg-charts";
import type { ProjectAnalyticsDTO } from "@/modules/reports/project-analytics.service";

interface ReportsWorkloadTabProps {
  analytics: ProjectAnalyticsDTO;
}

export function ReportsWorkloadTab({ analytics }: ReportsWorkloadTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Tổng Estimate kế hoạch</p>
            <p className="mt-1 text-2xl font-bold">
              {analytics.workloadSummary.totalPlannedEstimateHours}h
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Estimate đã xong (DONE)</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {analytics.workloadSummary.donePlannedEstimateHours}h
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Độ phủ Estimate</p>
            <p className="mt-1 text-2xl font-bold">
              {analytics.workloadSummary.estimateCoveragePercent}%
            </p>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="pt-4">
            <p className="text-xs text-amber-800">Task chưa ước lượng (Unestimated)</p>
            <p className="mt-1 text-2xl font-bold text-amber-950">
              {analytics.workloadSummary.unestimatedTaskCount}/
              {analytics.workloadSummary.totalTasks}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Khối lượng kế hoạch theo Sprint &amp; Backlog (Aggregate)
            </CardTitle>
            <CardDescription>
              Tổng hợp cấp Project (không hiển thị giờ thực tế hay chia bảng cá nhân).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <HorizontalBreakdownBars
              items={analytics.workloadSummary.bySprint.map((bucket) => ({
                key: bucket.sprintId ?? "backlog",
                label: bucket.sprintName,
                value: bucket.plannedEstimateHours,
                displayValue: `${bucket.plannedEstimateHours}h (${bucket.completedEstimateHours}h xong)`,
                sublabel: `${bucket.totalTasks} Task · ${bucket.unestimatedTaskCount} chưa có Estimate`,
                colorClass: bucket.sprintId ? "bg-sky-600" : "bg-slate-500",
              }))}
            />
            <div className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
              {analytics.workloadSummary.limitations.map((note) => (
                <p key={note}>• {note}</p>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Tuổi nợ Quá hạn hiện tại (Overdue Aging · {analytics.overdueAnalytics.totalOverdueNow}{" "}
              Task)
            </CardTitle>
            <CardDescription>
              To Do: {analytics.overdueAnalytics.overdueByStatus.TODO} · In Progress:{" "}
              {analytics.overdueAnalytics.overdueByStatus.IN_PROGRESS} · Chờ Review:{" "}
              {analytics.overdueAnalytics.overdueByStatus.REVIEW}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBreakdownBars
              items={analytics.overdueAnalytics.agingBuckets.map((bucket) => ({
                key: bucket.key,
                label: `Quá hạn ${bucket.label}`,
                value: bucket.count,
                maxValue: Math.max(1, analytics.overdueAnalytics.totalOverdueNow),
                displayValue: `${bucket.count} Task`,
                colorClass:
                  bucket.key === "OVER_14_DAYS"
                    ? "bg-red-700"
                    : bucket.key === "8_14_DAYS"
                      ? "bg-red-500"
                      : bucket.key === "4_7_DAYS"
                        ? "bg-orange-500"
                        : "bg-amber-500",
              }))}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Xu hướng Trễ Deadline trong kỳ (Overdue Slip Trend)
            </CardTitle>
            <CardDescription>
              Task có deadline nằm trong kỳ đã chọn nhưng chưa xong hoặc hoàn thành trễ hạn.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SvgStackedBarChart
              ariaLabel="Biểu đồ xu hướng Task trễ deadline"
              firstLabel="Hoàn thành trễ hạn"
              secondLabel="Đang mở & Quá hạn"
              firstColor="#f59e0b"
              secondColor="#dc2626"
              points={analytics.overdueAnalytics.slipTrend.map((pt) => ({
                bucketKey: pt.bucketKey,
                label: pt.label,
                firstValue: pt.lateCompletedCount,
                secondValue: pt.overdueActiveCount,
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

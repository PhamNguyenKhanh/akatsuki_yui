"use client";

import * as React from "react";
import Link from "next/link";
import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
} from "@/components/reports/reports-constants";
import {
  SvgDonutChart,
  SvgDualLineTrendChart,
  SvgStackedBarChart,
} from "@/components/reports/svg-charts";
import { formatHcmDateVi } from "@/lib/timezone";
import type { ProjectAnalyticsDTO } from "@/modules/reports/project-analytics.service";

interface ReportsOverviewTabProps {
  projectId: string;
  analytics: ProjectAnalyticsDTO;
}

export function ReportsOverviewTab({ projectId, analytics }: ReportsOverviewTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Tổng Task</p>
            <p className="mt-1 text-2xl font-bold">{analytics.summary.totalTasks}</p>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="pt-4">
            <p className="text-xs text-emerald-700">Hoàn thành</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">
              {analytics.summary.completedTasks}
            </p>
          </CardContent>
        </Card>
        <Card className="border-sky-200 bg-sky-50/40">
          <CardContent className="pt-4">
            <p className="text-xs text-sky-700">Đang làm</p>
            <p className="mt-1 text-2xl font-bold text-sky-900">
              {analytics.summary.inProgressTasks}
            </p>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="pt-4">
            <p className="text-xs text-amber-700">Chờ Review</p>
            <p className="mt-1 text-2xl font-bold text-amber-900">
              {analytics.summary.reviewTasks}
            </p>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50/40">
          <CardContent className="pt-4">
            <p className="text-xs text-red-700">Đang quá hạn</p>
            <p className="mt-1 text-2xl font-bold text-red-900">{analytics.summary.overdueTasks}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Tỷ lệ duyệt Review</p>
            <p className="mt-1 text-2xl font-bold">
              {analytics.summary.overallReviewApprovalRatePercent}%
            </p>
          </CardContent>
        </Card>
      </div>

      {(analytics.summary.activeSprints?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" />
              Sprint đang thực hiện ({analytics.summary.activeSprints.length})
            </CardTitle>
            <CardDescription>
              Hỗ trợ nhiều Sprint ACTIVE chạy song song trong cùng Project.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {analytics.summary.activeSprints.map((sp) => (
              <Link
                key={sp.id}
                href={`/projects/${projectId}/sprints/${sp.id}`}
                className="flex flex-col gap-1.5 rounded-lg border border-border p-3 transition hover:bg-slate-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{sp.name}</span>
                  <Badge variant="default" className="text-xs">
                    {sp.progressPercent}% ({sp.doneTasks}/{sp.totalTasks})
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatHcmDateVi(sp.startDate)} – {formatHcmDateVi(sp.endDate)}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Xu hướng Tạo mới &amp; Hoàn thành Task</CardTitle>
            <CardDescription></CardDescription>
          </CardHeader>
          <CardContent>
            <SvgDualLineTrendChart
              ariaLabel="Biểu đồ xu hướng tạo và hoàn thành Task"
              primaryLabel="Hoàn thành (DONE)"
              secondaryLabel="Tạo mới"
              points={analytics.completionTrend.map((pt) => ({
                bucketKey: pt.bucketKey,
                label: pt.label,
                primaryValue: pt.completedCount,
                secondaryValue: pt.createdCount,
              }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phân bổ Trạng thái Task</CardTitle>
            <CardDescription>Ảnh chụp trạng thái hiện tại của toàn Project.</CardDescription>
          </CardHeader>
          <CardContent>
            <SvgDonutChart
              ariaLabel="Biểu đồ phân bổ trạng thái Task"
              centerLabel="Task"
              slices={analytics.statusDistribution.map((item) => ({
                key: item.status,
                label: STATUS_LABELS[item.status],
                value: item.count,
                color: STATUS_COLORS[item.status],
                sublabel: `${item.plannedEstimateHours}h kế hoạch`,
              }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phân bổ Mức độ Ưu tiên</CardTitle>
            <CardDescription>Số Task và giờ kế hoạch theo độ ưu tiên.</CardDescription>
          </CardHeader>
          <CardContent>
            <SvgDonutChart
              ariaLabel="Biểu đồ phân bổ độ ưu tiên Task"
              centerLabel="Task"
              slices={analytics.priorityDistribution.map((item) => ({
                key: item.priority,
                label: PRIORITY_LABELS[item.priority],
                value: item.totalCount,
                color: PRIORITY_COLORS[item.priority],
                sublabel: `${item.doneCount} DONE`,
              }))}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Lịch sử Duyệt / Từ chối Review (Rework Trend)
            </CardTitle>
            <CardDescription>
              Trong kỳ: {analytics.reviewAnalytics.summary.approvedInWindow} Approved ·{" "}
              {analytics.reviewAnalytics.summary.rejectedInWindow} Rejected (Rework Rate:{" "}
              {analytics.reviewAnalytics.summary.reworkRateInWindowPercent}%).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SvgStackedBarChart
              ariaLabel="Biểu đồ quyết định Review APPROVED và REJECTED"
              firstLabel="Approved"
              secondLabel="Rejected"
              points={analytics.reviewAnalytics.trend.map((item) => ({
                bucketKey: item.bucketKey,
                label: item.label,
                firstValue: item.approvedCount,
                secondValue: item.rejectedCount,
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

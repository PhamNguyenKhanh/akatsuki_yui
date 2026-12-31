"use client";

import * as React from "react";
import { ShieldAlert, UserCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MemberContributionReportDTO } from "@/modules/reports/member-contribution.service";

interface ReportsMembersTabProps {
  memberContribution: MemberContributionReportDTO;
  includeRemoved: boolean;
  isLoading: boolean;
  onToggleIncludeRemoved: (nextIncludeRemoved: boolean) => void;
}

export function ReportsMembersTab({
  memberContribution,
  includeRemoved,
  isLoading,
  onToggleIncludeRemoved,
}: ReportsMembersTabProps) {
  return (
    <div className="space-y-5">
      <Alert>
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>Nguyên tắc minh bạch &amp; phi cộng dồn</AlertTitle>
        <AlertDescription className="space-y-1 text-xs">
          {memberContribution.disclaimers.map((d) => (
            <p key={d}>• {d}</p>
          ))}
        </AlertDescription>
      </Alert>

      {memberContribution.viewScope === "SELF_ONLY" && (
        <Alert>
          <UserCheck className="h-4 w-4" />
          <AlertTitle>Phạm vi dữ liệu cá nhân</AlertTitle>
          <AlertDescription>
            Để đảm bảo bảo mật đồng đội, bạn chỉ xem được dòng đóng góp của riêng mình cùng tổng hợp
            chung của toàn Project.
          </AlertDescription>
        </Alert>
      )}

      {/* Project Totals Header */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Tổng hợp đối chiếu toàn Project (Project Totals)
          </CardTitle>
          <CardDescription>
            Phân loại quyền sở hữu Task hiện tại:{" "}
            {memberContribution.projectTotals.soleAssignedTasks} Sole-Assigned ·{" "}
            {memberContribution.projectTotals.coAssignedTasks} Co-Assigned ·{" "}
            {memberContribution.projectTotals.unassignedTasks} Chưa giao ·{" "}
            {memberContribution.projectTotals.unestimatedTaskCount} Task chưa có Estimate.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">Tổng Task Project</p>
            <p className="text-xl font-bold">{memberContribution.projectTotals.totalTasks}</p>
          </div>
          <div className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">DONE (Project)</p>
            <p className="text-xl font-bold text-emerald-700">
              {memberContribution.projectTotals.doneTasks}
            </p>
          </div>
          <div className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">Quá hạn (Project)</p>
            <p className="text-xl font-bold text-red-700">
              {memberContribution.projectTotals.overdueTasks}
            </p>
          </div>
          <div className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">Estimate kế hoạch</p>
            <p className="text-xl font-bold">
              {memberContribution.projectTotals.totalPlannedEstimateHours}h
            </p>
          </div>
          <div className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">Độ phủ Estimate</p>
            <p className="text-xl font-bold">
              {memberContribution.projectTotals.estimateCoveragePercent}%
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="text-base">
              Chi tiết tham gia &amp; hành động ghi nhận được ({memberContribution.members.length})
            </CardTitle>
            <CardDescription>
              Sắp xếp theo vai trò và bảng chữ cái; không xếp hạng theo chỉ số hoàn thành.
            </CardDescription>
          </div>

          {memberContribution.viewScope === "ALL_MEMBERS" &&
            memberContribution.hasDepartedMembers && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={includeRemoved}
                  disabled={isLoading}
                  onChange={(e) => onToggleIncludeRemoved(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Hiển thị thành viên đã rời Project
              </label>
            )}
        </CardHeader>

        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thành viên</TableHead>
                <TableHead className="text-right">Đang giao</TableHead>
                <TableHead className="text-right">Đã xong</TableHead>
                <TableHead className="text-right">In Prog / Rev / Overdue</TableHead>
                <TableHead className="text-right">Estimate kế hoạch</TableHead>
                <TableHead className="text-right">Lịch sử tham gia</TableHead>
                <TableHead className="text-right">Hành động trong kỳ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {memberContribution.members.map((row) => (
                <TableRow key={row.userId}>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">{row.fullName}</span>
                      <Badge
                        variant={row.membershipStatus === "LEFT_PROJECT" ? "outline" : "secondary"}
                        className={
                          row.membershipStatus === "LEFT_PROJECT"
                            ? "border-amber-300 bg-amber-50 text-amber-800"
                            : ""
                        }
                      >
                        {row.membershipBadge}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {row.email} · {row.projectRole}
                    </p>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <span className="font-bold text-slate-900">{row.currentAssigned.total}</span> (
                    {row.currentAssigned.soleAssignedCount} / {row.currentAssigned.coAssignedCount})
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <span className="font-semibold text-emerald-700">
                      {row.currentAssigned.completedCount} (
                      {row.currentAssigned.completionRatePercent}%)
                    </span>
                    <br />
                    <span className="text-muted-foreground">
                      {row.currentAssigned.completedSoleCount} Sole ·{" "}
                      {row.currentAssigned.completedCoAssignedCount} Co
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    {row.currentAssigned.inProgressCount} / {row.currentAssigned.reviewCount} /{" "}
                    <span
                      className={
                        row.currentAssigned.overdueCount > 0 ? "font-semibold text-red-700" : ""
                      }
                    >
                      {row.currentAssigned.overdueCount}
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <span className="font-semibold">
                      {row.currentAssigned.plannedEstimateHours.total}h
                    </span>
                    <br />
                    <span className="text-muted-foreground">
                      {row.currentAssigned.plannedEstimateHours.sole}h Sole ·{" "}
                      {row.currentAssigned.plannedEstimateHours.coAssigned}h Co
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <span>
                      Từng tham gia:{" "}
                      <strong>{row.historicalAssignments.uniqueTasksEverAssigned}</strong> Task
                    </span>
                    <br />
                    <span className="text-muted-foreground">
                      Cũ: {row.historicalAssignments.formerTasksDistinctCount} (
                      {row.historicalAssignments.historicalDoneDistinctCount} DONE) ·{" "}
                      {row.historicalAssignments.totalAssignmentEpisodes} lượt gán
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <span>
                      <strong>{row.verifiableActivity.taskHistoryActionsTotal}</strong> TaskHistory
                    </span>
                    <br />
                    <span className="text-muted-foreground">
                      Review: {row.verifiableActivity.reviewsConductedTotal} (
                      {row.verifiableActivity.reviewsApprovedCount}A/
                      {row.verifiableActivity.reviewsRejectedCount}R) ·{" "}
                      {row.verifiableActivity.activityLogsCount} Logs
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

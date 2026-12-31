"use client";

import * as React from "react";
import Link from "next/link";
import { ProjectStatus, SprintStatus, TaskStatus } from "@prisma/client";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Kanban,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { SprintStatusBadge } from "@/components/shared/status-badge";
import { SprintVisibilityButton } from "@/components/tasks/visibility-toggle-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatSprintZaloSummary } from "@/lib/zalo-summary";
import type { SprintAnalyticsDTO } from "@/modules/sprints/sprint-analytics.service";
import type { SprintDetailDTO } from "@/modules/sprints/sprint.types";

interface SprintDetailHeaderProps {
  sprint: SprintDetailDTO;
  analytics: SprintAnalyticsDTO;
  isAdmin: boolean;
  canManageSprint: boolean;
  isArchived: boolean;
  canEdit: boolean;
  canActivate: boolean;
  busyAction: boolean;
  formatDateVi: (value: Date | string) => string;
  onOpenAssignModal: () => void;
  onActivate: () => void;
  onOpenCancelDialog: () => void;
  onOpenCompleteModal: () => void;
  onReopen: () => void;
  onOpenDeleteDialog: () => void;
}

export function SprintDetailHeader({
  sprint,
  analytics,
  isAdmin,
  canManageSprint,
  isArchived,
  canEdit,
  canActivate,
  busyAction,
  formatDateVi,
  onOpenAssignModal,
  onActivate,
  onOpenCancelDialog,
  onOpenCompleteModal,
  onReopen,
  onOpenDeleteDialog,
}: SprintDetailHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href={`/projects/${sprint.projectId}/sprints`}>
              <ArrowLeft className="h-4 w-4" />
              <span>Danh sách Sprints</span>
            </Link>
          </Button>
          <span className="text-xs text-muted-foreground">·</span>
          <Link
            href={`/projects/${sprint.projectId}`}
            className="text-sm font-medium text-muted-foreground hover:underline"
          >
            {sprint.project.name}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{sprint.name}</h1>
          <SprintStatusBadge status={sprint.status} />
          {sprint.isHidden && (
            <Badge variant="outline" className="border-slate-400 bg-slate-100 text-slate-700">
              Đã ẩn
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {formatDateVi(sprint.startDate)} – {formatDateVi(sprint.endDate)}
          </span>
          <span>· Tạo bởi {sprint.createdBy.fullName}</span>
        </div>

        {sprint.goal && (
          <p className="max-w-3xl whitespace-pre-line text-sm text-slate-700">{sprint.goal}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {isAdmin && sprint.project.status !== ProjectStatus.ARCHIVED && (
          <SprintVisibilityButton
            sprintId={sprint.id}
            sprintName={sprint.name}
            sprintStatus={sprint.status}
            taskCount={sprint.taskStats.totalTasks}
            isHidden={Boolean(sprint.isHidden)}
          />
        )}
        <CopyZaloButton
          getText={() =>
            formatSprintZaloSummary({
              sprintName: sprint.name,
              projectName: sprint.project.name,
              status: sprint.status,
              startDateText: formatDateVi(sprint.startDate),
              endDateText: formatDateVi(sprint.endDate),
              totalTasks: analytics.progress.totalTasks,
              doneCount: analytics.progress.doneCount,
              inProgressCount: analytics.progress.inProgressCount,
              reviewCount: analytics.progress.reviewCount,
              todoCount: analytics.progress.todoCount,
              overdueCount: analytics.progress.overdueCount,
              progressPercent: analytics.progress.progressPercent,
              hasEstimateData: analytics.burndown.hasEstimateData,
              completedEstimateHours: analytics.burndown.completedEstimateHours,
              remainingEstimateHours: analytics.burndown.remainingEstimateHours,
              currentScopeHours: analytics.burndown.currentScopeHours,
              reviewTasks: sprint.tasks
                .filter((t) => t.status === TaskStatus.REVIEW)
                .map((t) => ({
                  code: t.code,
                  title: t.title,
                  assigneeNames: t.assignees.map((a) => a.user.fullName),
                  deadlineText: formatDateVi(t.deadline),
                })),
              overdueTasks: sprint.tasks
                .filter((t) => t.isOverdue && t.status !== TaskStatus.DONE)
                .map((t) => ({
                  code: t.code,
                  title: t.title,
                  assigneeNames: t.assignees.map((a) => a.user.fullName),
                  deadlineText: formatDateVi(t.deadline),
                })),
              sprintUrl:
                typeof window !== "undefined"
                  ? `${window.location.origin}/projects/${sprint.projectId}/sprints/${sprint.id}`
                  : undefined,
            })
          }
          successMessage={`Đã copy báo cáo Sprint "${sprint.name}" chuẩn Zalo.`}
        />

        <Button asChild variant="outline" size="sm">
          <Link href={`/projects/${sprint.projectId}/kanban?scope=SPRINT&sprintId=${sprint.id}`}>
            <Kanban className="h-4 w-4" />
            <span>Kanban Sprint</span>
          </Link>
        </Button>

        {canEdit && (
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/projects/${sprint.projectId}/sprints/${sprint.id}/edit`}>
                <Pencil className="h-4 w-4" />
                <span>Chỉnh sửa</span>
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenAssignModal}
              disabled={busyAction}
            >
              <Plus className="h-4 w-4" />
              <span>Đưa Task từ Backlog</span>
            </Button>
          </>
        )}

        {canManageSprint && !isArchived && sprint.status === SprintStatus.PLANNED && (
          <>
            <Button
              type="button"
              size="sm"
              disabled={!canActivate || busyAction}
              onClick={onActivate}
              title={
                sprint.project.status !== ProjectStatus.ACTIVE
                  ? "Project phải ACTIVE trước khi kích hoạt Sprint"
                  : undefined
              }
            >
              <Play className="h-4 w-4" />
              <span>Kích hoạt Sprint</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busyAction}
              onClick={onOpenCancelDialog}
            >
              <XCircle className="h-4 w-4" />
              <span>Hủy Sprint</span>
            </Button>
          </>
        )}

        {canManageSprint && !isArchived && sprint.status === SprintStatus.ACTIVE && (
          <Button type="button" size="sm" disabled={busyAction} onClick={onOpenCompleteModal}>
            <CheckCircle2 className="h-4 w-4" />
            <span>Hoàn thành Sprint</span>
          </Button>
        )}

        {canManageSprint && !isArchived && sprint.status === SprintStatus.CANCELLED && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busyAction}
            onClick={onReopen}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Khởi chạy lại Sprint</span>
          </Button>
        )}

        {canManageSprint &&
          !isArchived &&
          (sprint.status === SprintStatus.PLANNED || sprint.status === SprintStatus.CANCELLED) && (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busyAction}
              onClick={onOpenDeleteDialog}
            >
              <Trash2 className="h-4 w-4" />
              <span>Xóa Sprint</span>
            </Button>
          )}
      </div>
    </div>
  );
}

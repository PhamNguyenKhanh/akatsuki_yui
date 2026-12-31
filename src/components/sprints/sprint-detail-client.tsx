"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProjectStatus, SprintStatus, TaskStatus } from "@prisma/client";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { SprintWrappedCard } from "@/components/gamification/sprint-wrapped-card";
import { SprintBurndownChart } from "@/components/sprints/sprint-burndown-chart";
import {
  SprintDetailDialogs,
  type PendingTaskMoveConfirmation,
} from "@/components/sprints/sprint-detail-dialogs";
import { SprintDetailHeader } from "@/components/sprints/sprint-detail-header";
import { SprintTasksTable } from "@/components/sprints/sprint-tasks-table";
import { DependencyGraphView } from "@/components/tasks/dependency-graph-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { SprintWrappedDTO } from "@/modules/gamification/gamification.service";
import type { SprintAnalyticsDTO } from "@/modules/sprints/sprint-analytics.service";
import {
  activateSprintAction,
  cancelSprintAction,
  deleteSprintAction,
  moveSprintTaskAction,
  reopenSprintAction,
} from "@/modules/sprints/sprint.actions";
import { formatSprintDateYmd } from "@/modules/sprints/sprint.schema";
import type { SprintDetailDTO, SprintTargetOptionDTO } from "@/modules/sprints/sprint.types";
import type { DependencyGraphDTO } from "@/modules/tasks/dependency-graph.engine";
import type { TaskSummaryDTO } from "@/modules/tasks/task.types";

function formatDateVi(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const [y, m, d] = formatSprintDateYmd(date).split("-");
  return `${d}/${m}/${y}`;
}

function formatDateTimeVi(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

interface SprintDetailClientProps {
  sprint: SprintDetailDTO;
  analytics: SprintAnalyticsDTO;
  sprintWrapped?: SprintWrappedDTO | null;
  dependencyGraph?: DependencyGraphDTO | null;
  targetSprints: SprintTargetOptionDTO[];
  backlogCandidates: TaskSummaryDTO[];
  isAdmin?: boolean;
  canManageSprint: boolean;
  overlapWarning?: string;
}

export function SprintDetailClient({
  sprint,
  analytics,
  sprintWrapped = null,
  dependencyGraph = null,
  targetSprints,
  backlogCandidates,
  isAdmin = false,
  canManageSprint,
  overlapWarning,
}: SprintDetailClientProps) {
  const router = useRouter();
  const [busyAction, setBusyAction] = React.useState(false);
  const [assignModalOpen, setAssignModalOpen] = React.useState(false);
  const [completeModalOpen, setCompleteModalOpen] = React.useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [pendingReviewMove, setPendingReviewMove] =
    React.useState<PendingTaskMoveConfirmation | null>(null);

  const isArchived = sprint.project.status === ProjectStatus.ARCHIVED;
  const isPlanningEligible =
    sprint.status === SprintStatus.PLANNED || sprint.status === SprintStatus.ACTIVE;
  const canEdit = canManageSprint && !isArchived && isPlanningEligible;
  const canActivate =
    canManageSprint &&
    !isArchived &&
    sprint.status === SprintStatus.PLANNED &&
    sprint.project.status === ProjectStatus.ACTIVE;

  async function handleActivate() {
    setBusyAction(true);
    try {
      const result = await activateSprintAction(sprint.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Đã kích hoạt Sprint "${sprint.name}".`);
      router.refresh();
    } catch {
      toast.error("Không thể kích hoạt Sprint. Vui lòng thử lại.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleConfirmCancel() {
    setBusyAction(true);
    try {
      const result = await cancelSprintAction(sprint.id, {
        reason: cancelReason.trim() ? cancelReason.trim() : null,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setCancelDialogOpen(false);
      setCancelReason("");
      toast.success(`Đã hủy Sprint "${sprint.name}" và trả các Task chưa xong về Backlog.`);
      router.refresh();
    } catch {
      toast.error("Không thể hủy Sprint. Vui lòng thử lại.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleReopenSprint() {
    setBusyAction(true);
    try {
      const result = await reopenSprintAction(sprint.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Đã khởi chạy lại Sprint "${sprint.name}" về trạng thái PLANNED.`);
      router.refresh();
    } catch {
      toast.error("Không thể khởi chạy lại Sprint. Vui lòng thử lại.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleConfirmDeleteSprint() {
    setBusyAction(true);
    try {
      const result = await deleteSprintAction(sprint.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDeleteDialogOpen(false);
      toast.success(
        result.data.returnedTaskCount > 0
          ? `Đã xóa Sprint "${result.data.name}" và trả ${result.data.returnedTaskCount} Task về Backlog.`
          : `Đã xóa Sprint "${result.data.name}".`
      );
      router.push(`/projects/${result.data.projectId}/sprints`);
    } catch {
      toast.error("Không thể xóa Sprint. Vui lòng thử lại.");
    } finally {
      setBusyAction(false);
    }
  }

  async function executeTaskMove(taskId: string, targetSprintId: string | null, label: string) {
    setBusyAction(true);
    try {
      const result = await moveSprintTaskAction(sprint.id, taskId, { targetSprintId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(
        targetSprintId === null
          ? "Đã trả Task về Product Backlog."
          : `Đã chuyển Task sang ${label}.`
      );
      router.refresh();
    } catch {
      toast.error("Không thể chuyển Task. Vui lòng thử lại.");
    } finally {
      setBusyAction(false);
    }
  }

  function requestTaskMove(task: TaskSummaryDTO, targetSprintId: string | null, label: string) {
    if (task.status === TaskStatus.REVIEW) {
      setPendingReviewMove({
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        targetSprintId,
        targetLabel: label,
      });
      return;
    }
    void executeTaskMove(task.id, targetSprintId, label);
  }

  return (
    <div className="space-y-6">
      <SprintDetailHeader
        sprint={sprint}
        analytics={analytics}
        isAdmin={isAdmin}
        canManageSprint={canManageSprint}
        isArchived={isArchived}
        canEdit={canEdit}
        canActivate={canActivate}
        busyAction={busyAction}
        formatDateVi={formatDateVi}
        onOpenAssignModal={() => setAssignModalOpen(true)}
        onActivate={() => void handleActivate()}
        onOpenCancelDialog={() => setCancelDialogOpen(true)}
        onOpenCompleteModal={() => setCompleteModalOpen(true)}
        onReopen={() => void handleReopenSprint()}
        onOpenDeleteDialog={() => setDeleteDialogOpen(true)}
      />

      {overlapWarning && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-900">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Cảnh báo trùng lịch Sprint (Không chặn thao tác)</AlertTitle>
          <AlertDescription>
            Khoảng thời gian của Sprint này giao với Sprint khác trong cùng Project:{" "}
            <strong>{overlapWarning}</strong>.
          </AlertDescription>
        </Alert>
      )}

      {sprint.status === SprintStatus.PLANNED && sprint.project.status !== ProjectStatus.ACTIVE && (
        <Alert>
          <AlertTitle>Project đang ở trạng thái {sprint.project.status}</AlertTitle>
          <AlertDescription>
            Theo quy định, Project phải ở trạng thái <strong>ACTIVE</strong> mới có thể kích hoạt
            Sprint. Bạn vẫn có thể lập kế hoạch và đưa Task từ Backlog vào Sprint này trước.
          </AlertDescription>
        </Alert>
      )}

      <SprintBurndownChart analytics={analytics} />

      {sprintWrapped &&
        (sprint.status === SprintStatus.ACTIVE || sprint.status === SprintStatus.COMPLETED) && (
          <SprintWrappedCard wrapped={sprintWrapped} />
        )}

      {dependencyGraph && (
        <DependencyGraphView
          projectId={sprint.projectId}
          graph={dependencyGraph}
          title={`Sơ đồ Phụ thuộc Sprint (${dependencyGraph.summary.totalEdges} liên kết)`}
          description="Hiển thị các phụ thuộc nội bộ giữa các Task trong Sprint này cùng Đường găng và Nút thắt cổ chai."
          compact
        />
      )}

      <SprintTasksTable
        projectId={sprint.projectId}
        tasks={sprint.tasks}
        targetSprints={targetSprints}
        canEdit={canEdit}
        busyAction={busyAction}
        formatDateVi={formatDateVi}
        onOpenAssignModal={() => setAssignModalOpen(true)}
        onRequestTaskMove={requestTaskMove}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nhật ký hoạt động Sprint</CardTitle>
          <CardDescription>
            Các sự kiện khởi tạo, kích hoạt, điều chỉnh và tổng kết.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sprint.activities.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có hoạt động nào được ghi nhận.</p>
          ) : (
            <ol className="space-y-2.5 text-sm">
              {sprint.activities.map((activity) => (
                <li
                  key={activity.id}
                  className="flex flex-col justify-between gap-1 rounded-md border border-border px-3 py-2 sm:flex-row sm:items-center"
                >
                  <div>
                    <Badge variant="outline" className="mr-2 font-mono text-xs">
                      {activity.action}
                    </Badge>
                    <span className="font-medium text-slate-900">
                      {activity.actorName ?? "Hệ thống"}
                    </span>
                    {activity.description && (
                      <p className="mt-1 text-xs text-slate-600">{activity.description}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTimeVi(activity.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <SprintDetailDialogs
        sprint={sprint}
        backlogCandidates={backlogCandidates}
        busyAction={busyAction}
        assignModalOpen={assignModalOpen}
        onAssignModalOpenChange={setAssignModalOpen}
        completeModalOpen={completeModalOpen}
        onCompleteModalOpenChange={setCompleteModalOpen}
        cancelDialogOpen={cancelDialogOpen}
        onCancelDialogOpenChange={(open) => {
          setCancelDialogOpen(open);
          if (!open) setCancelReason("");
        }}
        cancelReason={cancelReason}
        onCancelReasonChange={setCancelReason}
        onConfirmCancel={() => void handleConfirmCancel()}
        pendingReviewMove={pendingReviewMove}
        onDismissPendingReviewMove={() => setPendingReviewMove(null)}
        onConfirmPendingReviewMove={(move) => {
          setPendingReviewMove(null);
          void executeTaskMove(move.taskId, move.targetSprintId, move.targetLabel);
        }}
        deleteDialogOpen={deleteDialogOpen}
        onDeleteDialogOpenChange={setDeleteDialogOpen}
        onConfirmDeleteSprint={() => void handleConfirmDeleteSprint()}
      />
    </div>
  );
}

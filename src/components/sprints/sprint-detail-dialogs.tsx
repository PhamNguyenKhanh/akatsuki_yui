"use client";

import { AssignBacklogDialog } from "@/components/sprints/assign-backlog-dialog";
import { SprintCompleteModal } from "@/components/sprints/sprint-complete-modal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SprintDetailDTO } from "@/modules/sprints/sprint.types";
import type { TaskSummaryDTO } from "@/modules/tasks/task.types";

export interface PendingTaskMoveConfirmation {
  taskId: string;
  taskCode: string;
  taskTitle: string;
  targetSprintId: string | null;
  targetLabel: string;
}

interface SprintDetailDialogsProps {
  sprint: SprintDetailDTO;
  backlogCandidates: TaskSummaryDTO[];
  busyAction: boolean;
  assignModalOpen: boolean;
  onAssignModalOpenChange: (open: boolean) => void;
  completeModalOpen: boolean;
  onCompleteModalOpenChange: (open: boolean) => void;
  cancelDialogOpen: boolean;
  onCancelDialogOpenChange: (open: boolean) => void;
  cancelReason: string;
  onCancelReasonChange: (reason: string) => void;
  onConfirmCancel: () => void;
  pendingReviewMove: PendingTaskMoveConfirmation | null;
  onDismissPendingReviewMove: () => void;
  onConfirmPendingReviewMove: (move: PendingTaskMoveConfirmation) => void;
  deleteDialogOpen: boolean;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onConfirmDeleteSprint: () => void;
}

export function SprintDetailDialogs({
  sprint,
  backlogCandidates,
  busyAction,
  assignModalOpen,
  onAssignModalOpenChange,
  completeModalOpen,
  onCompleteModalOpenChange,
  cancelDialogOpen,
  onCancelDialogOpenChange,
  cancelReason,
  onCancelReasonChange,
  onConfirmCancel,
  pendingReviewMove,
  onDismissPendingReviewMove,
  onConfirmPendingReviewMove,
  deleteDialogOpen,
  onDeleteDialogOpenChange,
  onConfirmDeleteSprint,
}: SprintDetailDialogsProps) {
  return (
    <>
      <AssignBacklogDialog
        open={assignModalOpen}
        onOpenChange={onAssignModalOpenChange}
        projectId={sprint.projectId}
        sprintId={sprint.id}
        sprintName={sprint.name}
        backlogTasks={backlogCandidates}
      />

      <SprintCompleteModal
        open={completeModalOpen}
        onOpenChange={onCompleteModalOpenChange}
        sprint={sprint}
      />

      <AlertDialog open={cancelDialogOpen} onOpenChange={onCancelDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy Sprint &ldquo;{sprint.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Chỉ Sprint ở trạng thái PLANNED mới có thể hủy. Mọi Task chưa DONE trong Sprint này sẽ
              được trả về Product Backlog và ghi nhận trong lịch sử Task.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-sprint-reason">Lý do hủy Sprint (tuỳ chọn)</Label>
            <Textarea
              id="cancel-sprint-reason"
              rows={3}
              value={cancelReason}
              onChange={(e) => onCancelReasonChange(e.target.value)}
              placeholder="Ví dụ: Điều chỉnh kế hoạch phạm vi học kỳ..."
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyAction}>Đóng</AlertDialogCancel>
            <AlertDialogAction
              disabled={busyAction}
              onClick={(e) => {
                e.preventDefault();
                onConfirmCancel();
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {busyAction ? "Đang hủy..." : "Xác nhận hủy Sprint"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingReviewMove !== null}
        onOpenChange={(open) => {
          if (!open) onDismissPendingReviewMove();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Task đang chờ Review</AlertDialogTitle>
            <AlertDialogDescription>
              Task{" "}
              <strong>
                {pendingReviewMove?.taskCode} · {pendingReviewMove?.taskTitle}
              </strong>{" "}
              hiện đang ở trạng thái <strong>REVIEW</strong>. Bạn có chắc muốn chuyển Task này sang{" "}
              <strong>{pendingReviewMove?.targetLabel}</strong> không?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyAction}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={busyAction}
              onClick={(e) => {
                e.preventDefault();
                if (!pendingReviewMove) return;
                onConfirmPendingReviewMove(pendingReviewMove);
              }}
            >
              Vẫn chuyển Task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={onDeleteDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa vĩnh viễn Sprint &ldquo;{sprint.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Sprint sẽ bị xóa vĩnh viễn khỏi Project.{" "}
              {sprint.tasks.length > 0
                ? `${sprint.tasks.length} Task hiện đang gắn với Sprint này sẽ được tự động trả về Product Backlog.`
                : "Hiện không có Task nào đang gắn với Sprint này."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyAction}>Đóng</AlertDialogCancel>
            <AlertDialogAction
              disabled={busyAction}
              onClick={(e) => {
                e.preventDefault();
                onConfirmDeleteSprint();
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {busyAction ? "Đang xóa..." : "Xác nhận xóa Sprint"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

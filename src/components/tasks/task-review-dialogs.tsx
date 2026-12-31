"use client";

import { TaskReviewModal, type TaskReviewModalMode } from "@/components/tasks/task-review-modal";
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
import type { TaskDetailDTO } from "@/modules/tasks/task.types";

interface TaskReviewDialogsProps {
  task: TaskDetailDTO;
  reviewModalOpen: boolean;
  reviewModalMode: TaskReviewModalMode;
  onReviewModalOpenChange: (open: boolean) => void;
  deleteDialogOpen: boolean;
  deleteBusy: boolean;
  onDeleteDialogOpenChange: (open: boolean) => void;
  onConfirmDelete: () => void;
}

export function TaskReviewDialogs({
  task,
  reviewModalOpen,
  reviewModalMode,
  onReviewModalOpenChange,
  deleteDialogOpen,
  deleteBusy,
  onDeleteDialogOpenChange,
  onConfirmDelete,
}: TaskReviewDialogsProps) {
  return (
    <>
      <TaskReviewModal
        open={reviewModalOpen}
        onOpenChange={onReviewModalOpenChange}
        mode={reviewModalMode}
        projectId={task.projectId}
        taskId={task.id}
        taskTitle={task.title}
        taskCode={task.code}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={onDeleteDialogOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa vĩnh viễn Task {task.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn sắp xóa Task <strong>{task.title}</strong>. Toàn bộ bình luận, checklist đầu việc,
              phân công, lịch sử và liên kết phụ thuộc gắn với Task này sẽ bị xóa vĩnh viễn.
              {(task.dependents.length > 0 || task.dependencies.length > 0) &&
                ` Lưu ý: Task này đang có ${task.dependencies.length} phụ thuộc đầu vào và ${task.dependents.length} Task phụ thuộc vào nó.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy}
              onClick={(e) => {
                e.preventDefault();
                onConfirmDelete();
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleteBusy ? "Đang xóa..." : "Xác nhận xóa Task"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

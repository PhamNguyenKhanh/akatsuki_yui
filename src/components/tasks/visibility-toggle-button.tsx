"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SprintStatus, TaskStatus } from "@prisma/client";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { hideSprintAction, unhideSprintAction } from "@/modules/sprints/sprint.actions";
import { hideTaskAction, unhideTaskAction } from "@/modules/tasks/task.actions";

interface TaskVisibilityButtonProps {
  taskId: string;
  taskTitle: string;
  taskStatus: TaskStatus;
  isHidden: boolean;
  compact?: boolean;
}

export function TaskVisibilityButton({
  taskId,
  taskTitle,
  taskStatus,
  isHidden,
  compact = false,
}: TaskVisibilityButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = React.useState(false);

  const canHide = taskStatus === TaskStatus.TODO || taskStatus === TaskStatus.DONE;
  if (!isHidden && !canHide) {
    return null;
  }

  async function handleConfirm() {
    setIsPending(true);
    const result = isHidden ? await unhideTaskAction(taskId) : await hideTaskAction(taskId);
    setIsPending(false);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }

    toast.success(isHidden ? "Đã hiện lại Task." : "Đã ẩn Task.");
    router.refresh();
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          className={compact ? "h-7 px-2 text-xs" : undefined}
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isHidden ? (
            <Eye className="h-3.5 w-3.5" />
          ) : (
            <EyeOff className="h-3.5 w-3.5" />
          )}
          <span>{isHidden ? "Hiện lại" : compact ? "Ẩn" : "Ẩn Task"}</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isHidden ? "Hiện lại Task này?" : "Ẩn Task này?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {isHidden
              ? `Task "${taskTitle}" sẽ hiển thị trở lại trong danh sách công việc, Kanban, tìm kiếm và báo cáo.`
              : `Task "${taskTitle}" sẽ bị ẩn khỏi mọi thành viên, tìm kiếm và số liệu báo cáo. Chỉ quản trị viên (ADMIN) mới có thể bật chế độ xem mục đã ẩn để khôi phục lại.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
          <AlertDialogAction onClick={() => void handleConfirm()} disabled={isPending}>
            {isHidden ? "Xác nhận hiện lại" : "Xác nhận ẩn"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface SprintVisibilityButtonProps {
  sprintId: string;
  sprintName: string;
  sprintStatus: SprintStatus;
  taskCount: number;
  isHidden: boolean;
  compact?: boolean;
}

export function SprintVisibilityButton({
  sprintId,
  sprintName,
  sprintStatus,
  taskCount,
  isHidden,
  compact = false,
}: SprintVisibilityButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = React.useState(false);

  const canHide =
    sprintStatus === SprintStatus.PLANNED ||
    sprintStatus === SprintStatus.COMPLETED ||
    sprintStatus === SprintStatus.CANCELLED;

  if (!isHidden && !canHide) {
    return null;
  }

  async function handleConfirm() {
    setIsPending(true);
    const result = isHidden
      ? await unhideSprintAction(sprintId)
      : await hideSprintAction(sprintId);
    setIsPending(false);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }

    toast.success(
      isHidden
        ? "Đã hiện lại Sprint và các Task bên trong."
        : `Đã ẩn Sprint cùng ${result.data.affectedTaskCount ?? taskCount} task bên trong.`
    );
    router.refresh();
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          className={compact ? "h-7 px-2 text-xs" : undefined}
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isHidden ? (
            <Eye className="h-3.5 w-3.5" />
          ) : (
            <EyeOff className="h-3.5 w-3.5" />
          )}
          <span>{isHidden ? "Hiện lại" : compact ? "Ẩn" : "Ẩn Sprint"}</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isHidden ? "Hiện lại Sprint này?" : "Ẩn Sprint này?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isHidden
              ? `Sprint "${sprintName}" và toàn bộ các Task thuộc Sprint (trừ Task đã ẩn riêng lẻ) sẽ hiển thị trở lại trên hệ thống và báo cáo.`
              : `Sẽ ẩn Sprint "${sprintName}" cùng toàn bộ ${taskCount} task bên trong khỏi mọi thành viên, tìm kiếm và số liệu báo cáo. Chỉ ADMIN mới có thể xem và hiện lại sau này.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
          <AlertDialogAction onClick={() => void handleConfirm()} disabled={isPending}>
            {isHidden ? "Xác nhận hiện lại" : "Xác nhận ẩn Sprint"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

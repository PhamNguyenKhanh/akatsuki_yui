"use client";

import * as React from "react";
import { TaskStatus } from "@prisma/client";
import { KanbanTaskCard } from "@/components/kanban/kanban-task-card";
import type { TaskReviewModalMode } from "@/components/tasks/task-review-modal";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { KanbanCardItemDTO } from "@/modules/sprints/kanban.service";
import type { StaleTaskItemDTO } from "@/modules/tasks/task-stale.service";

export const KANBAN_COLUMNS: Array<{
  status: TaskStatus;
  title: string;
  headerClass: string;
}> = [
  {
    status: TaskStatus.TODO,
    title: "To Do",
    headerClass:
      "border-slate-300 bg-slate-100/80 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100",
  },
  {
    status: TaskStatus.IN_PROGRESS,
    title: "In Progress",
    headerClass:
      "border-sky-300 bg-sky-50/80 text-sky-950 dark:border-sky-700/70 dark:bg-sky-950/55 dark:text-sky-200",
  },
  {
    status: TaskStatus.REVIEW,
    title: "Review",
    headerClass:
      "border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/55 dark:text-amber-200",
  },
  {
    status: TaskStatus.DONE,
    title: "Done",
    headerClass:
      "border-emerald-300 bg-emerald-50/80 text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/55 dark:text-emerald-200",
  },
];

export function isAllowedDropTarget(card: KanbanCardItemDTO, targetStatus: TaskStatus): boolean {
  if (card.status === targetStatus) return false;
  if (card.status === TaskStatus.TODO && targetStatus === TaskStatus.IN_PROGRESS) {
    return card.permissions.canStartProgress;
  }
  if (card.status === TaskStatus.IN_PROGRESS && targetStatus === TaskStatus.REVIEW) {
    return card.permissions.canSubmitReview;
  }
  if (card.status === TaskStatus.REVIEW && targetStatus === TaskStatus.DONE) {
    return card.permissions.canApproveOrReject;
  }
  if (card.status === TaskStatus.REVIEW && targetStatus === TaskStatus.IN_PROGRESS) {
    return card.permissions.canApproveOrReject;
  }
  return false;
}

export function getTransitionDeniedMessage(
  card: KanbanCardItemDTO,
  targetStatus: TaskStatus
): string {
  if (card.status === targetStatus) {
    return "Task đã nằm trong cột này.";
  }
  if (card.status === TaskStatus.DONE) {
    return "Task đã hoàn thành (DONE) không thể kéo sang trạng thái khác.";
  }
  if (card.status === TaskStatus.TODO && targetStatus !== TaskStatus.IN_PROGRESS) {
    return "Task ở To Do phải chuyển sang In Progress trước khi gửi Review hoặc hoàn thành.";
  }
  if (card.status === TaskStatus.IN_PROGRESS && targetStatus === TaskStatus.DONE) {
    return "Task đang In Progress phải được gửi sang Review để Leader/Admin duyệt trước khi sang Done.";
  }
  return "Bạn không có quyền hoặc quy trình không hỗ trợ bước chuyển trạng thái trực tiếp này.";
}

interface KanbanColumnProps {
  projectId: string;
  status: TaskStatus;
  title: string;
  headerClass: string;
  cards: KanbanCardItemDTO[];
  staleById: Map<string, StaleTaskItemDTO>;
  isArchived: boolean;
  busyTaskId: string | null;
  draggingCard: KanbanCardItemDTO | null;
  isValidTarget: boolean;
  isHovering: boolean;
  onDragOverColumn: (status: TaskStatus) => void;
  onDragLeaveColumn: (status: TaskStatus) => void;
  onDropOnColumn: (status: TaskStatus, event: React.DragEvent<HTMLDivElement>) => void;
  onDragStartCard: (card: KanbanCardItemDTO, event: React.DragEvent<HTMLDivElement>) => void;
  onDragEndCard: () => void;
  onStartProgress: (card: KanbanCardItemDTO) => void;
  onOpenReviewModal: (card: KanbanCardItemDTO, mode: TaskReviewModalMode) => void;
}

export function KanbanColumn({
  projectId,
  status,
  title,
  headerClass,
  cards,
  staleById,
  isArchived,
  busyTaskId,
  draggingCard,
  isValidTarget,
  isHovering,
  onDragOverColumn,
  onDragLeaveColumn,
  onDropOnColumn,
  onDragStartCard,
  onDragEndCard,
  onStartProgress,
  onOpenReviewModal,
}: KanbanColumnProps) {
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        onDragOverColumn(status);
      }}
      onDragLeave={() => onDragLeaveColumn(status)}
      onDrop={(event) => onDropOnColumn(status, event)}
      className={cn(
        "flex min-h-[420px] flex-col rounded-xl border border-border bg-muted/20 p-3 transition",
        isHovering && isValidTarget
          ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-300 dark:border-emerald-500/80 dark:bg-emerald-950/35 dark:ring-emerald-700/60"
          : "",
        isHovering && draggingCard && !isValidTarget && draggingCard.status !== status
          ? "border-red-300 bg-red-50/30 dark:border-red-700/70 dark:bg-red-950/30"
          : ""
      )}
    >
      <div
        className={cn(
          "mb-3 flex items-center justify-between rounded-lg border px-3 py-2",
          headerClass
        )}
      >
        <span className="text-sm font-semibold">{title}</span>
        <Badge variant="secondary" className="font-mono text-xs">
          {cards.length}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col gap-2.5">
        {cards.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground">
            Không có Task
          </div>
        ) : (
          cards.map((card) => (
            <KanbanTaskCard
              key={card.id}
              projectId={projectId}
              card={card}
              staleInfo={staleById.get(card.id) ?? null}
              isArchived={isArchived}
              isBusy={busyTaskId === card.id}
              isDragging={draggingCard?.id === card.id}
              onDragStartCard={onDragStartCard}
              onDragEndCard={onDragEndCard}
              onStartProgress={onStartProgress}
              onOpenReviewModal={onOpenReviewModal}
            />
          ))
        )}
      </div>
    </div>
  );
}

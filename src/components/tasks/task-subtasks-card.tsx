"use client";

import * as React from "react";
import {
  CheckSquare,
  ClipboardList,
  GripVertical,
  Loader2,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import {
  createTaskSubtaskAction,
  createTaskSubtasksBatchAction,
  deleteTaskSubtaskAction,
  reorderTaskSubtasksAction,
  toggleTaskSubtaskAction,
} from "@/modules/tasks/task-subtask.actions";
import { MAX_SUBTASK_BATCH_SIZE, parseBulkSubtaskLines } from "@/modules/tasks/task-subtask.schema";
import type { TaskSubtaskDTO } from "@/modules/tasks/task-subtask.service";

interface TaskSubtasksCardProps {
  projectId: string;
  taskId: string;
  initialSubtasks: TaskSubtaskDTO[];
  canEdit: boolean;
}

interface PendingBatchItem {
  key: string;
  title: string;
}

export function TaskSubtasksCard({
  projectId,
  taskId,
  initialSubtasks,
  canEdit,
}: TaskSubtasksCardProps) {
  const [subtasks, setSubtasks] = usePropSyncedState<TaskSubtaskDTO[]>(initialSubtasks);
  const [newTitle, setNewTitle] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [reordering, setReordering] = React.useState(false);

  // Bulk paste preview state
  const [pendingBatch, setPendingBatch] = React.useState<PendingBatchItem[]>([]);
  const [batchTruncatedCount, setBatchTruncatedCount] = React.useState(0);
  const batchCounterRef = React.useRef(1);

  // HTML5 Drag & Drop state
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [dragOverId, setDragOverId] = React.useState<string | null>(null);

  const completedCount = subtasks.filter((s) => s.isCompleted).length;
  const totalCount = subtasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const canDragReorder = canEdit && subtasks.length > 1 && !reordering && busyId === null;

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || adding || !canEdit) return;

    setAdding(true);
    const result = await createTaskSubtaskAction(taskId, projectId, { title: trimmed });
    setAdding(false);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }

    setSubtasks((prev) => [...prev, result.data]);
    setNewTitle("");
  }

  function handlePasteInput(event: React.ClipboardEvent<HTMLInputElement>) {
    if (!canEdit || adding) return;
    const rawText = event.clipboardData.getData("text");
    if (!rawText || !/\r?\n/.test(rawText)) {
      return;
    }

    const parsed = parseBulkSubtaskLines(rawText, MAX_SUBTASK_BATCH_SIZE);
    if (parsed.items.length < 2) {
      return;
    }

    event.preventDefault();
    const seed = batchCounterRef.current;
    batchCounterRef.current += 1;
    setPendingBatch(
      parsed.items.map((title, idx) => ({
        key: `batch-${seed}-${idx}`,
        title,
      }))
    );
    setBatchTruncatedCount(parsed.truncatedCount);
  }

  function handleRemoveBatchItem(key: string) {
    setPendingBatch((prev) => prev.filter((item) => item.key !== key));
  }

  function handleCancelBatch() {
    setPendingBatch([]);
    setBatchTruncatedCount(0);
  }

  async function handleConfirmBatch() {
    if (!canEdit || adding || pendingBatch.length === 0) return;
    const titles = pendingBatch.map((item) => item.title.trim()).filter(Boolean);
    if (titles.length === 0) {
      handleCancelBatch();
      return;
    }

    setAdding(true);
    const result = await createTaskSubtasksBatchAction(taskId, projectId, { titles });
    setAdding(false);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }

    setSubtasks((prev) => [...prev, ...result.data]);
    setPendingBatch([]);
    setBatchTruncatedCount(0);
    setNewTitle("");
    toast.success(`Đã thêm ${result.data.length} đầu việc con.`);
  }

  async function handleToggle(subtask: TaskSubtaskDTO) {
    if (!canEdit || busyId === subtask.id || reordering) return;
    const nextCompleted = !subtask.isCompleted;

    setSubtasks((prev) =>
      prev.map((item) => (item.id === subtask.id ? { ...item, isCompleted: nextCompleted } : item))
    );
    setBusyId(subtask.id);
    const result = await toggleTaskSubtaskAction(taskId, projectId, subtask.id, nextCompleted);
    setBusyId(null);

    if (!result.ok) {
      setSubtasks((prev) =>
        prev.map((item) =>
          item.id === subtask.id ? { ...item, isCompleted: subtask.isCompleted } : item
        )
      );
      toast.error(result.error.message);
      return;
    }

    setSubtasks((prev) => prev.map((item) => (item.id === subtask.id ? result.data : item)));
  }

  async function handleDelete(subtaskId: string) {
    if (!canEdit || busyId === subtaskId || reordering) return;
    setBusyId(subtaskId);
    const result = await deleteTaskSubtaskAction(taskId, projectId, subtaskId);
    setBusyId(null);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }

    setSubtasks((prev) => prev.filter((item) => item.id !== subtaskId));
  }

  function handleDragStart(subtaskId: string, event: React.DragEvent<HTMLLIElement>) {
    if (!canDragReorder) return;
    setDraggingId(subtaskId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", subtaskId);
  }

  function handleDragOver(targetId: string, event: React.DragEvent<HTMLLIElement>) {
    if (!canDragReorder || !draggingId || draggingId === targetId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverId !== targetId) {
      setDragOverId(targetId);
    }
  }

  function handleDragEnd() {
    setDraggingId(null);
    setDragOverId(null);
  }

  async function handleDrop(targetId: string, event: React.DragEvent<HTMLLIElement>) {
    event.preventDefault();
    const sourceId = draggingId || event.dataTransfer.getData("text/plain");
    setDraggingId(null);
    setDragOverId(null);

    if (!canDragReorder || !sourceId || sourceId === targetId) return;

    const fromIndex = subtasks.findIndex((item) => item.id === sourceId);
    const toIndex = subtasks.findIndex((item) => item.id === targetId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

    const previous = subtasks;
    const next = [...subtasks];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);

    setSubtasks(next);
    setReordering(true);
    const result = await reorderTaskSubtasksAction(
      taskId,
      projectId,
      next.map((item) => item.id)
    );
    setReordering(false);

    if (!result.ok) {
      setSubtasks(previous);
      toast.error(result.error.message);
      return;
    }

    setSubtasks(result.data);
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckSquare className="h-4 w-4 text-primary" />
            <span>
              Checklist đầu việc ({completedCount}/{totalCount})
            </span>
          </CardTitle>
          <CardDescription>
            Chia nhỏ các bước thực hiện nội bộ trong Task.{" "}
            {canEdit
              ? "Hỗ trợ dán danh sách nhiều dòng từ Zalo/Notion và kéo thả để sắp xếp thứ tự."
              : ""}
          </CardDescription>
        </div>
        {totalCount > 0 && (
          <span className="text-sm font-semibold text-emerald-700">{progressPercent}%</span>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {totalCount > 0 && (
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label="Tiến độ checklist đầu việc"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}

        {subtasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có đầu việc con nào.
            {canEdit
              ? " Nhập từng dòng hoặc dán (Ctrl+V) cả danh sách gạch đầu dòng vào ô bên dưới."
              : ""}
          </p>
        ) : (
          <ul className="space-y-2">
            {subtasks.map((subtask) => {
              const isBusy = busyId === subtask.id;
              const isDragging = draggingId === subtask.id;
              const isDropTarget = dragOverId === subtask.id && draggingId !== subtask.id;

              return (
                <li
                  key={subtask.id}
                  draggable={canDragReorder}
                  onDragStart={(e) => handleDragStart(subtask.id, e)}
                  onDragOver={(e) => handleDragOver(subtask.id, e)}
                  onDragLeave={() => {
                    if (dragOverId === subtask.id) setDragOverId(null);
                  }}
                  onDrop={(e) => void handleDrop(subtask.id, e)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 transition-colors",
                    canDragReorder && "cursor-grab active:cursor-grabbing",
                    isDragging && "opacity-45",
                    isDropTarget && "border-primary bg-primary/5 ring-1 ring-primary/40"
                  )}
                >
                  {canDragReorder && (
                    <GripVertical
                      className="h-4 w-4 shrink-0 text-muted-foreground/70"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    disabled={!canEdit || isBusy || reordering}
                    onClick={() => void handleToggle(subtask)}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2.5 text-left text-sm",
                      canEdit ? "cursor-pointer" : "cursor-default"
                    )}
                  >
                    {subtask.isCompleted ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span
                      className={cn(
                        "break-words",
                        subtask.isCompleted
                          ? "text-muted-foreground line-through"
                          : "text-slate-900"
                      )}
                    >
                      {subtask.title}
                    </span>
                  </button>

                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                      disabled={isBusy || reordering}
                      onClick={() => void handleDelete(subtask.id)}
                      title="Xóa đầu việc"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {canEdit && (
          <div className="space-y-3">
            <form onSubmit={(e) => void handleAdd(e)} className="flex gap-2">
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onPaste={handlePasteInput}
                placeholder="Thêm đầu việc... (có thể dán danh sách nhiều dòng từ Zalo/Notion)"
                maxLength={255}
                disabled={adding}
              />
              <Button type="submit" size="sm" disabled={adding || !newTitle.trim()}>
                {adding ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Thêm</span>
              </Button>
            </form>

            {pendingBatch.length > 0 && (
              <div className="space-y-2.5 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    <span>Phát hiện {pendingBatch.length} đầu việc từ nội dung vừa dán</span>
                  </div>
                  {batchTruncatedCount > 0 && (
                    <span className="text-[11px] text-amber-700 dark:text-amber-400">
                      (Đã giới hạn tối đa {MAX_SUBTASK_BATCH_SIZE} dòng, bỏ qua{" "}
                      {batchTruncatedCount} dòng dư)
                    </span>
                  )}
                </div>

                <ul className="max-h-48 space-y-1 overflow-y-auto pr-1">
                  {pendingBatch.map((item, idx) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded border border-border/70 bg-background px-2.5 py-1.5 text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate text-foreground">
                        <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">
                          {idx + 1}.
                        </span>
                        {item.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBatchItem(item.key)}
                        className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                        title="Bỏ dòng này"
                        aria-label={`Bỏ đầu việc ${item.title}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelBatch}
                    disabled={adding}
                    className="h-8 text-xs"
                  >
                    Hủy
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleConfirmBatch()}
                    disabled={adding || pendingBatch.length === 0}
                    className="h-8 gap-1.5 text-xs"
                  >
                    {adding ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>Thêm tất cả ({pendingBatch.length})</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

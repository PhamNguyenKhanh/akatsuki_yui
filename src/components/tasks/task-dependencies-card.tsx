"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TaskStatus } from "@prisma/client";
import { Loader2, Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { TaskStatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { syncTaskDependenciesAction } from "@/modules/tasks/task.actions";
import type {
  ProjectTaskOptionDTO,
  TaskDependencyItemDTO,
  TaskDependentItemDTO,
} from "@/modules/tasks/task.repository";

interface TaskDependenciesCardProps {
  projectId: string;
  taskId: string;
  dependencies: TaskDependencyItemDTO[];
  dependents: TaskDependentItemDTO[];
  candidateTasks: ProjectTaskOptionDTO[];
  canManageDependencies: boolean;
  isArchived: boolean;
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

export function TaskDependenciesCard({
  projectId,
  taskId,
  dependencies,
  dependents,
  candidateTasks,
  canManageDependencies,
  isArchived,
}: TaskDependenciesCardProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const currentDependencyIds = React.useMemo(
    () => new Set(dependencies.map((item) => item.dependsOnTaskId)),
    [dependencies]
  );

  const taskOptions = React.useMemo(() => {
    const map = new Map<string, Pick<ProjectTaskOptionDTO, "id" | "code" | "title" | "status">>();
    for (const candidate of candidateTasks) {
      if (candidate.id !== taskId) {
        map.set(candidate.id, {
          id: candidate.id,
          code: candidate.code,
          title: candidate.title,
          status: candidate.status,
        });
      }
    }
    for (const dep of dependencies) {
      if (!map.has(dep.dependsOnTaskId)) {
        map.set(dep.dependsOnTaskId, {
          id: dep.dependsOnTask.id,
          code: dep.dependsOnTask.code,
          title: dep.dependsOnTask.title,
          status: dep.dependsOnTask.status,
        });
      }
    }
    return Array.from(map.values());
  }, [candidateTasks, dependencies, taskId]);

  const filteredTasks = React.useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return taskOptions;
    return taskOptions.filter(
      (item) =>
        item.code.toLowerCase().includes(keyword) ||
        item.title.toLowerCase().includes(keyword) ||
        item.status.toLowerCase().includes(keyword)
    );
  }, [taskOptions, searchQuery]);

  const hasChanges = React.useMemo(
    () => !setsEqual(selectedIds, currentDependencyIds),
    [selectedIds, currentDependencyIds]
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedIds(new Set(currentDependencyIds));
      setSearchQuery("");
      setErrorMessage(null);
    }
  }

  function handleToggleTask(dependsOnTaskId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(dependsOnTaskId)) {
        next.delete(dependsOnTaskId);
      } else {
        next.add(dependsOnTaskId);
      }
      return next;
    });
    setErrorMessage(null);
  }

  async function handleSave() {
    if (!hasChanges || isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);

    const result = await syncTaskDependenciesAction(
      taskId,
      { dependsOnTaskIds: Array.from(selectedIds) },
      projectId
    );
    setIsSaving(false);

    if (!result.ok) {
      setErrorMessage(result.error.message);
      toast.error(result.error.message);
      return;
    }

    toast.success("Đã cập nhật danh sách phụ thuộc công việc.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-base">
            Phụ thuộc công việc ({dependencies.length} tiền điều kiện)
          </CardTitle>
          <CardDescription>
            Task vẫn có thể bắt đầu thực hiện, nhưng chỉ được Approve lên DONE khi mọi Task tiền
            điều kiện đã DONE. Không cho phép tạo chu trình.
          </CardDescription>
        </div>

        {canManageDependencies && !isArchived && (
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="outline" className="shrink-0">
                <Pencil className="h-3.5 w-3.5" />
                <span>Chỉnh sửa</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="overflow-hidden sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Chỉnh sửa Task tiền điều kiện</DialogTitle>
                <DialogDescription>
                  Tick để thêm hoặc bỏ tick để gỡ các Task cần hoàn thành trước Task này.
                </DialogDescription>
              </DialogHeader>

              <div className="min-w-0 space-y-3">
                {errorMessage && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Tìm theo mã Task, tiêu đề hoặc trạng thái..."
                    className="pl-9"
                  />
                </div>

                <div className="max-h-72 overflow-y-auto rounded-md border divide-y divide-border">
                  {filteredTasks.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Không tìm thấy Task phù hợp.
                    </p>
                  ) : (
                    filteredTasks.map((candidate) => {
                      const checked = selectedIds.has(candidate.id);
                      return (
                        <label
                          key={candidate.id}
                          className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-primary"
                            checked={checked}
                            onChange={() => handleToggleTask(candidate.id)}
                            disabled={isSaving}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                {candidate.code}
                              </span>
                              <span className="truncate font-medium text-slate-900">
                                {candidate.title}
                              </span>
                            </div>
                            <TaskStatusBadge status={candidate.status} />
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={isSaving}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={!hasChanges || isSaving}
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isSaving ? "Đang lưu..." : "Lưu"}</span>
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Cần hoàn thành trước (Predecessors)
          </p>
          {dependencies.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có Task tiền điều kiện nào.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {dependencies.map((dep) => {
                const isBlocking = dep.dependsOnTask.status !== TaskStatus.DONE;
                return (
                  <li key={dep.id} className="px-3 py-2.5 text-sm">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {dep.dependsOnTask.code}
                        </span>
                        <Link
                          href={`/projects/${projectId}/tasks/${dep.dependsOnTaskId}`}
                          className="font-medium text-slate-900 hover:text-primary hover:underline"
                        >
                          {dep.dependsOnTask.title}
                        </Link>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TaskStatusBadge status={dep.dependsOnTask.status} />
                        {isBlocking && (
                          <Badge
                            variant="outline"
                            className="border-amber-300 bg-amber-50 text-amber-800"
                          >
                            Đang chặn Approve
                          </Badge>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {dependents.length > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Các Task đang chờ Task này ({dependents.length})
            </p>
            <ul className="space-y-1.5">
              {dependents.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {item.task.code}
                    </span>
                    <Link
                      href={`/projects/${projectId}/tasks/${item.task.id}`}
                      className="font-medium text-slate-900 hover:text-primary hover:underline"
                    >
                      {item.task.title}
                    </Link>
                  </div>
                  <TaskStatusBadge status={item.task.status} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

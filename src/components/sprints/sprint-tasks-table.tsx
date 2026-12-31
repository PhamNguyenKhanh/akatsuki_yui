"use client";

import Link from "next/link";
import { TaskStatus } from "@prisma/client";
import { Plus, Undo2 } from "lucide-react";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/shared/status-badge";
import { SubtaskProgressBadge } from "@/components/tasks/subtask-progress-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SprintDetailDTO, SprintTargetOptionDTO } from "@/modules/sprints/sprint.types";
import type { TaskSummaryDTO } from "@/modules/tasks/task.types";

interface SprintTasksTableProps {
  projectId: string;
  tasks: SprintDetailDTO["tasks"];
  targetSprints: SprintTargetOptionDTO[];
  canEdit: boolean;
  busyAction: boolean;
  formatDateVi: (value: Date | string) => string;
  onOpenAssignModal: () => void;
  onRequestTaskMove: (task: TaskSummaryDTO, targetSprintId: string | null, label: string) => void;
}

export function SprintTasksTable({
  projectId,
  tasks,
  targetSprints,
  canEdit,
  busyAction,
  formatDateVi,
  onOpenAssignModal,
  onRequestTaskMove,
}: SprintTasksTableProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">
            Danh sách công việc trong Sprint ({tasks.length})
          </CardTitle>
          <CardDescription>
            Toàn bộ Task hiện đang gắn với Sprint. Task đã DONE sẽ được giữ cố định trong Sprint.
          </CardDescription>
        </div>
        {canEdit && (
          <Button type="button" size="sm" variant="outline" onClick={onOpenAssignModal}>
            <Plus className="h-4 w-4" />
            <span>Thêm từ Backlog</span>
          </Button>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {tasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Chưa có Task nào trong Sprint này.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Công việc</TableHead>
                  <TableHead>Ưu tiên</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead>Người thực hiện</TableHead>
                  {canEdit && <TableHead className="text-right">Điều phối Sprint</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => {
                  const isDone = task.status === TaskStatus.DONE;
                  return (
                    <TableRow key={task.id}>
                      <TableCell className="min-w-[240px]">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground">
                              {task.code}
                            </span>
                            <Link
                              href={`/projects/${projectId}/tasks/${task.id}`}
                              className="font-medium text-slate-900 hover:text-primary hover:underline"
                            >
                              {task.title}
                            </Link>
                          </div>
                          {(task.estimateHours !== null ||
                            (task.subtaskStats && task.subtaskStats.total > 0)) && (
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              {task.estimateHours !== null && (
                                <span>Ước lượng: {task.estimateHours} giờ</span>
                              )}
                              <SubtaskProgressBadge stats={task.subtaskStats} />
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <TaskPriorityBadge priority={task.priority} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <TaskStatusBadge status={task.status} />
                          {task.isOverdue && (
                            <Badge
                              variant="outline"
                              className="border-red-300 bg-red-50 text-red-700"
                            >
                              Quá hạn
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        <span className={task.isOverdue ? "font-medium text-red-700" : ""}>
                          {formatDateVi(task.deadline)}
                        </span>
                      </TableCell>
                      <TableCell className="min-w-[160px]">
                        {task.assignees.length === 0 ? (
                          <span className="text-xs text-muted-foreground">Chưa phân công</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {task.assignees.map((assignee) => (
                              <Badge key={assignee.id} variant="secondary" className="font-normal">
                                {assignee.user.fullName}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      {canEdit && (
                        <TableCell className="text-right">
                          {isDone ? (
                            <span className="text-xs text-muted-foreground">
                              Đã DONE (giữ trong Sprint)
                            </span>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busyAction}
                                onClick={() => onRequestTaskMove(task, null, "Product Backlog")}
                              >
                                <Undo2 className="h-3.5 w-3.5" />
                                <span>Về Backlog</span>
                              </Button>
                              {targetSprints.length > 0 && (
                                <Select
                                  disabled={busyAction}
                                  onValueChange={(targetId) => {
                                    const target = targetSprints.find((s) => s.id === targetId);
                                    onRequestTaskMove(
                                      task,
                                      targetId,
                                      target?.name ?? "Sprint khác"
                                    );
                                  }}
                                >
                                  <SelectTrigger className="h-8 w-[160px] text-xs">
                                    <SelectValue placeholder="Chuyển Sprint..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {targetSprints.map((target) => (
                                      <SelectItem key={target.id} value={target.id}>
                                        {target.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                            </div>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

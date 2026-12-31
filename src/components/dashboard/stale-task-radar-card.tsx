"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Clock, Link2 } from "lucide-react";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/shared/status-badge";
import { TaskNudgeButton } from "@/components/tasks/task-nudge-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StaleTaskItemDTO } from "@/modules/tasks/task-stale.service";

function formatStaleDuration(staleHours: number): string {
  if (staleHours >= 48) {
    const days = Math.floor(staleHours / 24);
    const remHours = staleHours % 24;
    return remHours > 0 ? `${days} ngày ${remHours}h` : `${days} ngày`;
  }
  return `${staleHours} giờ`;
}

interface StaleTaskRadarCardProps {
  staleTasks: StaleTaskItemDTO[];
  isReadOnly?: boolean;
  variant?: "dashboard" | "kanban";
}

export function StaleTaskRadarCard({
  staleTasks,
  isReadOnly = false,
  variant = "dashboard",
}: StaleTaskRadarCardProps) {
  const [threshold, setThreshold] = React.useState<48 | 72>(48);
  const [expanded, setExpanded] = React.useState(variant === "dashboard");
  const [cooldownMap, setCooldownMap] = React.useState<Record<string, number>>({});

  const count48h = staleTasks.length;
  const count72h = React.useMemo(
    () => staleTasks.filter((item) => item.isStale72h).length,
    [staleTasks]
  );

  const visibleTasks = React.useMemo(
    () => (threshold === 72 ? staleTasks.filter((item) => item.isStale72h) : staleTasks),
    [staleTasks, threshold]
  );

  if (variant === "kanban" && count48h === 0) {
    return null;
  }

  return (
    <Card className="border-amber-300/70 dark:border-amber-800/60">
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Radar Task đang đứng hình</span>
            <Badge
              variant="outline"
              className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/55 dark:text-amber-300"
            >
              {visibleTasks.length} Task
            </Badge>
          </CardTitle>
          <CardDescription className="mt-0.5">
            Các Task ở trạng thái In Progress / Review chưa có cập nhật lịch sử hoặc bình luận mới
            trong {threshold === 72 ? "hơn 72 giờ (3 ngày)" : "hơn 48 giờ (2 ngày)"}.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={threshold === 48 ? "default" : "outline"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setThreshold(48)}
          >
            ≥ 48h ({count48h})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={threshold === 72 ? "default" : "outline"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setThreshold(72)}
          >
            ≥ 72h ({count72h})
          </Button>
          {variant === "kanban" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? (
                <>
                  Thu gọn <ChevronUp className="ml-1 h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Xem danh sách <ChevronDown className="ml-1 h-3.5 w-3.5" />
                </>
              )}
            </Button>
          )}
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0">
          {visibleTasks.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Không có Task nào đứng hình quá {threshold} giờ — tiến độ nhóm đang vận hành tốt!
              </span>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {visibleTasks.map((task) => {
                const effectiveCooldown =
                  cooldownMap[task.id] ?? task.cooldownRemainingMinutes;
                return (
                  <div
                    key={task.id}
                    className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs text-muted-foreground">
                          {task.code}
                        </span>
                        <TaskStatusBadge status={task.status} />
                        <TaskPriorityBadge priority={task.priority} />
                        <Badge
                          variant="outline"
                          className="inline-flex items-center gap-1 border-amber-300 bg-amber-50 text-[11px] text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/55 dark:text-amber-300"
                        >
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>Đứng hình {formatStaleDuration(task.staleHours)}</span>
                        </Badge>
                        {task.blockingCount > 0 && (
                          <Badge
                            variant="outline"
                            className="inline-flex items-center gap-1 border-red-300 bg-red-50 text-[11px] text-red-800 dark:border-red-800/70 dark:bg-red-950/55 dark:text-red-300"
                          >
                            <Link2 className="h-3 w-3 shrink-0" />
                            <span>Đang chặn {task.blockingCount} Task</span>
                          </Badge>
                        )}
                      </div>

                      <Link
                        href={`/projects/${task.projectId}/tasks/${task.id}`}
                        className="block truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {task.title}
                      </Link>

                      <p className="text-xs text-muted-foreground">
                        {task.assignees.length > 0
                          ? `Phụ trách: ${task.assignees.map((a) => a.fullName).join(", ")}`
                          : "Chưa phân công"}
                        {task.sprintName ? ` · Sprint: ${task.sprintName}` : ""}
                      </p>
                    </div>

                    {!isReadOnly && (
                      <div className="shrink-0">
                        <TaskNudgeButton
                          taskId={task.id}
                          status={task.status}
                          initialCooldownMinutes={effectiveCooldown}
                          size="xs"
                          onNudged={(mins) =>
                            setCooldownMap((prev) => ({ ...prev, [task.id]: mins }))
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

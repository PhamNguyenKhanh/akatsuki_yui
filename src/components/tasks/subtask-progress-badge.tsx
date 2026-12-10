"use client";

import * as React from "react";
import { CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskSubtaskStatsDTO } from "@/modules/tasks/task.repository";

interface SubtaskProgressBadgeProps {
  stats?: TaskSubtaskStatsDTO | null;
  showBar?: boolean;
  className?: string;
}

export function SubtaskProgressBadge({
  stats,
  showBar = false,
  className,
}: SubtaskProgressBadgeProps) {
  if (!stats || stats.total <= 0) {
    return null;
  }

  const percent = Math.round((stats.completed / stats.total) * 100);
  const isAllDone = stats.completed === stats.total;

  if (!showBar) {
    return (
      <span
        title={`Checklist đầu việc: ${stats.completed}/${stats.total} (${percent}%)`}
        className={cn(
          "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium",
          isAllDone
            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300"
            : "border-border bg-muted/60 text-muted-foreground",
          className
        )}
      >
        <CheckSquare className="h-3 w-3 shrink-0" />
        <span>
          {stats.completed}/{stats.total}
        </span>
      </span>
    );
  }

  return (
    <div
      className={cn("space-y-1", className)}
      title={`Checklist đầu việc: ${stats.completed}/${stats.total} (${percent}%)`}
    >
      <div className="flex items-center justify-between text-[11px]">
        <span
          className={cn(
            "inline-flex items-center gap-1 font-medium",
            isAllDone ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"
          )}
        >
          <CheckSquare className="h-3 w-3 shrink-0" />
          <span>
            {stats.completed}/{stats.total} đầu việc
          </span>
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            isAllDone ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"
          )}
        >
          {percent}%
        </span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Tiến độ đầu việc con"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            isAllDone
              ? "bg-emerald-500"
              : percent >= 50
                ? "bg-sky-500"
                : "bg-slate-400 dark:bg-slate-500"
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

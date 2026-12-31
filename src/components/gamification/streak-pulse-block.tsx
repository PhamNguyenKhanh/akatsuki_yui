"use client";

import * as React from "react";
import { Flame, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TeamStreakDTO } from "@/modules/gamification/gamification.engine";

interface StreakPulseBlockProps {
  streak: TeamStreakDTO;
  title: string;
  recordLabel: string;
  variant?: "team" | "personal";
  className?: string;
}

export function StreakPulseBlock({
  streak,
  title,
  recordLabel,
  variant = "team",
  className,
}: StreakPulseBlockProps) {
  const isPersonal = variant === "personal";

  return (
    <div className={cn("rounded-xl border border-border/80 bg-background/80 p-3.5", className)}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
              isPersonal
                ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400"
                : "bg-orange-100 text-orange-600 dark:bg-orange-950/70 dark:text-orange-400"
            )}
          >
            {isPersonal ? <UserCheck className="h-5 w-5" /> : <Flame className="h-5 w-5" />}
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {streak.currentStreakDays}
              </span>
              <span className="text-xs font-medium text-muted-foreground">ngày liên tiếp</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {recordLabel}: <strong>{streak.longestStreakDays} ngày</strong>
              {streak.activeToday ? " · Hôm nay đã có tiến độ ✅" : " · Chờ hoạt động hôm nay"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {streak.recentWeekActivity.map((day) => (
          <div
            key={day.ymd}
            title={`${day.dayLabel} (${day.ymd}): ${
              day.hasActivity
                ? "Có đẩy tiến độ"
                : day.isWeekend
                  ? "Cuối tuần (nghỉ không gãy chuỗi)"
                  : "Chưa ghi nhận hoạt động"
            }`}
            className="flex flex-col items-center gap-1"
          >
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium transition-colors",
                day.hasActivity
                  ? isPersonal
                    ? "bg-emerald-500 text-white shadow-xs"
                    : "bg-orange-500 text-white shadow-xs"
                  : day.isWeekend
                    ? "border border-dashed border-muted-foreground/40 bg-muted/40 text-muted-foreground"
                    : "bg-muted text-muted-foreground",
                day.isToday && "ring-2 ring-amber-400 ring-offset-1 ring-offset-background"
              )}
            >
              {day.hasActivity ? "🔥" : day.isWeekend ? "·" : ""}
            </span>
            <span
              className={cn(
                "text-[10px]",
                day.isToday ? "font-semibold text-foreground" : "text-muted-foreground"
              )}
            >
              {day.dayLabel}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

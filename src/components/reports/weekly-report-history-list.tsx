"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { formatHcmDateVi } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import type { SavedWeeklyReportDTO } from "@/modules/reports/weekly-report.service";

interface WeeklyReportHistoryListProps {
  reports: SavedWeeklyReportDTO[];
  selectedReportId: string | undefined;
  isAdmin: boolean;
  onSelectReport: (reportId: string) => void;
}

export function WeeklyReportHistoryList({
  reports,
  selectedReportId,
  isAdmin,
  onSelectReport,
}: WeeklyReportHistoryListProps) {
  return (
    <div className="space-y-2 lg:col-span-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Chọn kỳ báo cáo ({reports.length})
      </p>
      <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
        {reports.map((item) => {
          const isSelected = selectedReportId === item.id;
          const isPublished = item.status === "PUBLISHED";
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectReport(item.id)}
              className={cn(
                "w-full rounded-xl border p-3 text-left transition-colors",
                isSelected
                  ? "border-primary bg-primary/5 ring-1 ring-primary/40"
                  : "border-border bg-card hover:bg-muted/50"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="line-clamp-2 text-sm font-semibold text-foreground">
                  {item.title}
                </span>
                {isAdmin && (
                  <Badge
                    variant={isPublished ? "default" : "outline"}
                    className={cn(
                      "shrink-0 text-[10px]",
                      isPublished
                        ? "bg-emerald-600 text-white hover:bg-emerald-600"
                        : "border-amber-400 text-amber-700 dark:text-amber-300"
                    )}
                  >
                    {isPublished ? "Công khai" : "Nháp"}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatHcmDateVi(item.fromDate)} – {formatHcmDateVi(item.toDate)} · nhánh{" "}
                <code>{item.baseBranch}</code>
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { TaskPriority } from "@prisma/client";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { TaskPriorityBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatHcmDateVi } from "@/lib/timezone";
import type { parseImportInput } from "@/modules/tasks/task-import.parser";

type ImportPreviewRow = ReturnType<typeof parseImportInput>["rows"][number];

export function computeDuplicateTitleKeys(rows: ImportPreviewRow[]): Set<string> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const normalized = row.rawTitle.trim().toLowerCase();
    if (!normalized || normalized === "(trống)") continue;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  const duplicates = new Set<string>();
  for (const [key, count] of counts.entries()) {
    if (count > 1) {
      duplicates.add(key);
    }
  }
  return duplicates;
}

function isValidPriority(value: string): value is TaskPriority {
  return (
    value === TaskPriority.LOW ||
    value === TaskPriority.MEDIUM ||
    value === TaskPriority.HIGH ||
    value === TaskPriority.CRITICAL
  );
}

function formatPreviewDeadline(value: string): string {
  if (!value || value === "-") return "-";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return formatHcmDateVi(value);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return formatHcmDateVi(date);
}

interface TaskImportPreviewStepProps {
  visibleRows: ImportPreviewRow[];
  validCount: number;
  errorCount: number;
  removedCount: number;
  duplicateTitleKeys: Set<string>;
  onRemoveRow: (rowIndex: number) => void;
}

export function TaskImportPreviewStep({
  visibleRows,
  validCount,
  errorCount,
  removedCount,
  duplicateTitleKeys,
  onRemoveRow,
}: TaskImportPreviewStepProps) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-medium text-slate-900">
          Xem trước danh sách ({visibleRows.length} tasks)
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
            Hợp lệ: {validCount}
          </Badge>
          {errorCount > 0 && (
            <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
              Lỗi: {errorCount}
            </Badge>
          )}
          {removedCount > 0 && (
            <Badge variant="outline" className="text-slate-600">
              Đã bỏ: {removedCount}
            </Badge>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead className="min-w-[200px]">Tiêu đề</TableHead>
              <TableHead className="w-28">Priority</TableHead>
              <TableHead className="w-28">Deadline</TableHead>
              <TableHead className="w-20">Estimate</TableHead>
              <TableHead className="w-20 text-center">Subtasks</TableHead>
              <TableHead className="min-w-[180px]">Trạng thái</TableHead>
              <TableHead className="w-10 text-right"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.map((row, index) => {
              const normalizedTitle = row.rawTitle.trim().toLowerCase();
              const isDuplicateTitle = row.isValid && duplicateTitleKeys.has(normalizedTitle);

              return (
                <TableRow
                  key={row.rowIndex}
                  className={!row.isValid ? "bg-rose-50/70 hover:bg-rose-50" : undefined}
                >
                  <TableCell className="text-xs text-muted-foreground">{index + 1}</TableCell>
                  <TableCell className="max-w-[260px]">
                    <div className="truncate font-medium text-slate-900" title={row.rawTitle}>
                      {row.rawTitle}
                    </div>
                    {isDuplicateTitle && (
                      <Badge
                        variant="outline"
                        className="mt-1 border-amber-300 bg-amber-50 text-[11px] text-amber-800"
                      >
                        <AlertTriangle className="mr-1 h-3 w-3" />
                        Trùng tiêu đề trong danh sách
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {isValidPriority(row.displayPriority) ? (
                      <TaskPriorityBadge priority={row.displayPriority} />
                    ) : (
                      <span className="text-xs font-medium text-rose-700">
                        {row.displayPriority}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {formatPreviewDeadline(row.displayDeadline)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {row.displayEstimateHours}
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {row.subtaskCount > 0 ? (
                      <Badge variant="secondary">{row.subtaskCount}</Badge>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {row.isValid ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Hợp lệ
                      </span>
                    ) : (
                      <div className="space-y-0.5 text-xs text-rose-700">
                        {row.errors.map((err, errIdx) => (
                          <div key={errIdx} className="leading-snug">
                            • {err}
                          </div>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-slate-500 hover:text-rose-700"
                      onClick={() => onRemoveRow(row.rowIndex)}
                      aria-label={`Bỏ dòng ${index + 1}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

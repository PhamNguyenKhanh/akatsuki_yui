"use client";

import * as React from "react";
import { SprintStatus, TaskPriority } from "@prisma/client";
import { ClipboardCopy, FileUp, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SprintTargetOptionDTO } from "@/modules/sprints/sprint.types";
import type { ImportFormatMode } from "@/modules/tasks/task-import.parser";

export const TASK_IMPORT_BACKLOG_VALUE = "__BACKLOG__";

const PRIORITY_OPTIONS: { value: TaskPriority; label: string }[] = [
  { value: TaskPriority.LOW, label: "Thấp (LOW)" },
  { value: TaskPriority.MEDIUM, label: "Trung bình (MEDIUM)" },
  { value: TaskPriority.HIGH, label: "Cao (HIGH)" },
  { value: TaskPriority.CRITICAL, label: "Khẩn cấp (CRITICAL)" },
];

interface TaskImportInputStepProps {
  formatMode: ImportFormatMode;
  detectedFormat: "json" | "markdown";
  rawText: string;
  defaultDeadlineYmd: string;
  defaultPriority: TaskPriority;
  selectedSprintId: string;
  targetSprints: SprintTargetOptionDTO[];
  showSprintSelector: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onModeChange: (mode: ImportFormatMode) => void;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onCopyAiPrompt: () => void;
  onRawTextChange: (value: string) => void;
  onDefaultDeadlineChange: (value: string) => void;
  onDefaultPriorityChange: (value: TaskPriority) => void;
  onSelectedSprintChange: (value: string) => void;
}

export function TaskImportInputStep({
  formatMode,
  detectedFormat,
  rawText,
  defaultDeadlineYmd,
  defaultPriority,
  selectedSprintId,
  targetSprints,
  showSprintSelector,
  fileInputRef,
  onModeChange,
  onFileChange,
  onCopyAiPrompt,
  onRawTextChange,
  onDefaultDeadlineChange,
  onDefaultPriorityChange,
  onSelectedSprintChange,
}: TaskImportInputStepProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-md border bg-slate-50 p-1">
          {(
            [
              { id: "auto", label: "Tự động" },
              { id: "json", label: "JSON" },
              { id: "markdown", label: "Markdown" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onModeChange(tab.id)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                formatMode === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
          {formatMode === "auto" && rawText.trim().length > 0 && (
            <Badge variant="outline" className="ml-1 text-[11px]">
              Nhận diện: {detectedFormat === "json" ? "JSON" : "Markdown"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.md,.markdown,.txt,application/json,text/markdown"
            className="hidden"
            onChange={onFileChange}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>Chọn file (.json / .md)</span>
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={onCopyAiPrompt}>
            <ClipboardCopy className="h-3.5 w-3.5" />
            <span>Copy Prompt mẫu cho AI</span>
          </Button>
          {rawText.trim().length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onRawTextChange("")}
              aria-label="Xóa nội dung"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <Textarea
        value={rawText}
        onChange={(event) => onRawTextChange(event.target.value)}
        rows={7}
        className="font-mono text-xs"
        placeholder={[
          "Ví dụ Markdown:",
          "## [HIGH] Xây dựng trang đăng nhập | 2026-12-20 | 4h",
          "Triển khai form đăng nhập và kiểm tra phiên.",
          "- [ ] Thiết kế UI form",
          "- [ ] Kết nối Auth.js",
          "",
          'Hoặc dán mảng JSON: [{ "title": "...", "priority": "HIGH", "deadline": "2026-12-20", "subtasks": ["..."] }]',
        ].join("\n")}
      />

      <div
        className={`grid grid-cols-1 gap-3 ${showSprintSelector ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
      >
        <div className="space-y-1.5">
          <Label htmlFor="import-default-deadline" className="text-xs">
            Deadline mặc định (khi thiếu)
          </Label>
          <Input
            id="import-default-deadline"
            type="date"
            value={defaultDeadlineYmd}
            onChange={(event) => onDefaultDeadlineChange(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="import-default-priority" className="text-xs">
            Priority mặc định (khi thiếu)
          </Label>
          <Select
            value={defaultPriority}
            onValueChange={(value) => onDefaultPriorityChange(value as TaskPriority)}
          >
            <SelectTrigger id="import-default-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITY_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {showSprintSelector && (
          <div className="space-y-1.5">
            <Label htmlFor="import-target-sprint" className="text-xs">
              Sprint đích (tùy chọn)
            </Label>
            <Select value={selectedSprintId} onValueChange={onSelectedSprintChange}>
              <SelectTrigger id="import-target-sprint">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TASK_IMPORT_BACKLOG_VALUE}>
                  Product Backlog (mặc định)
                </SelectItem>
                {targetSprints.map((sprint) => (
                  <SelectItem key={sprint.id} value={sprint.id}>
                    {sprint.name} (
                    {sprint.status === SprintStatus.ACTIVE ? "Đang chạy" : "Kế hoạch"})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </div>
  );
}

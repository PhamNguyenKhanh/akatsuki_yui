"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SprintStatus, TaskPriority } from "@prisma/client";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileUp,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { TaskPriorityBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Label } from "@/components/ui/label";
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
import { Textarea } from "@/components/ui/textarea";
import { addDaysToYmd, formatHcmDateVi, formatHcmYmd } from "@/lib/timezone";
import type { SprintTargetOptionDTO } from "@/modules/sprints/sprint.repository";
import {
  buildAiImportPrompt,
  MAX_BULK_IMPORT_TASKS,
  parseImportInput,
  type ImportFormatMode,
  type ImportTaskPayloadItem,
} from "@/modules/tasks/task-import.parser";

const BACKLOG_VALUE = "__BACKLOG__";
const MAX_CLIENT_FILE_BYTES = 512 * 1024;

interface TaskImportModalProps {
  projectId: string;
  targetSprints?: SprintTargetOptionDTO[];
  canManageSprint?: boolean;
}

const PRIORITY_OPTIONS: { value: TaskPriority; label: string }[] = [
  { value: TaskPriority.LOW, label: "Thấp (LOW)" },
  { value: TaskPriority.MEDIUM, label: "Trung bình (MEDIUM)" },
  { value: TaskPriority.HIGH, label: "Cao (HIGH)" },
  { value: TaskPriority.CRITICAL, label: "Khẩn cấp (CRITICAL)" },
];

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

export function TaskImportModal({
  projectId,
  targetSprints = [],
  canManageSprint = false,
}: TaskImportModalProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = React.useState(false);
  const [formatMode, setFormatMode] = React.useState<ImportFormatMode>("auto");
  const [rawText, setRawText] = React.useState("");
  const [defaultDeadlineYmd, setDefaultDeadlineYmd] = React.useState<string>(() =>
    addDaysToYmd(formatHcmYmd(), 7)
  );
  const [defaultPriority, setDefaultPriority] = React.useState<TaskPriority>(TaskPriority.MEDIUM);
  const [selectedSprintId, setSelectedSprintId] = React.useState<string>(BACKLOG_VALUE);
  const [removedRowIndices, setRemovedRowIndices] = React.useState<Set<number>>(new Set());
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const parsedResult = React.useMemo(
    () =>
      parseImportInput(rawText, {
        mode: formatMode,
        defaults: {
          deadlineYmd: defaultDeadlineYmd,
          priority: defaultPriority,
        },
      }),
    [rawText, formatMode, defaultDeadlineYmd, defaultPriority]
  );

  const visibleRows = React.useMemo(
    () => parsedResult.rows.filter((row) => !removedRowIndices.has(row.rowIndex)),
    [parsedResult.rows, removedRowIndices]
  );

  const duplicateTitleKeys = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of visibleRows) {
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
  }, [visibleRows]);

  const validRows = React.useMemo(
    () => visibleRows.filter((row) => row.isValid && row.payload !== null),
    [visibleRows]
  );
  const errorRows = React.useMemo(() => visibleRows.filter((row) => !row.isValid), [visibleRows]);
  const exceedsBatchLimit = visibleRows.length > MAX_BULK_IMPORT_TASKS;

  const canSubmit =
    !isSubmitting &&
    validRows.length > 0 &&
    errorRows.length === 0 &&
    !exceedsBatchLimit &&
    (parsedResult.parseError === null || parsedResult.rows.length > 0);

  const activePromptFormat = formatMode === "auto" ? parsedResult.detectedFormat : formatMode;

  function handleRawTextChange(nextText: string) {
    setRawText(nextText);
    setRemovedRowIndices(new Set());
    setSubmitError(null);
  }

  function handleModeChange(nextMode: ImportFormatMode) {
    setFormatMode(nextMode);
    setRemovedRowIndices(new Set());
    setSubmitError(null);
  }

  function handleRemoveRow(rowIndex: number) {
    setRemovedRowIndices((prev) => {
      const next = new Set(prev);
      next.add(rowIndex);
      return next;
    });
    setSubmitError(null);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      toast.error("File quá lớn (tối đa 512KB). Hãy chia nhỏ danh sách task.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".json")) {
        setFormatMode("json");
      } else if (lowerName.endsWith(".md") || lowerName.endsWith(".markdown")) {
        setFormatMode("markdown");
      } else {
        setFormatMode("auto");
      }
      setRawText(content);
      setRemovedRowIndices(new Set());
      setSubmitError(null);
      toast.success(`Đã đọc file "${file.name}"`);
    };
    reader.onerror = () => {
      toast.error("Không thể đọc nội dung file. Vui lòng thử lại.");
    };
    reader.readAsText(file, "utf-8");
  }

  async function handleCopyAiPrompt() {
    const prompt = buildAiImportPrompt(activePromptFormat, defaultDeadlineYmd);
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success(
        `Đã copy prompt mẫu (${activePromptFormat === "json" ? "JSON" : "Markdown"}) cho AI!`
      );
    } catch {
      toast.error("Không thể copy tự động. Hãy kiểm tra quyền clipboard của trình duyệt.");
    }
  }

  function handleResetAndClose() {
    setRawText("");
    setRemovedRowIndices(new Set());
    setSubmitError(null);
    setSelectedSprintId(BACKLOG_VALUE);
    setOpen(false);
  }

  async function handleSubmitImport() {
    if (!canSubmit) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const tasksPayload: ImportTaskPayloadItem[] = validRows
        .map((row) => row.payload)
        .filter((item): item is ImportTaskPayloadItem => item !== null);

      const sprintId =
        canManageSprint && selectedSprintId !== BACKLOG_VALUE ? selectedSprintId : null;

      const response = await fetch(`/api/v1/projects/${projectId}/tasks/import`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tasks: tasksPayload,
          ...(sprintId ? { sprintId } : {}),
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | {
            success: true;
            data: { createdCount: number; taskIds: string[] };
          }
        | {
            success: false;
            error?: { message?: string };
          }
        | null;

      if (!response.ok || !body || !body.success) {
        const message =
          (body && !body.success && body.error?.message) ||
          "Không thể import danh sách Task. Vui lòng kiểm tra lại dữ liệu.";
        setSubmitError(message);
        toast.error(message);
        return;
      }

      toast.success(`Đã import thành công ${body.data.createdCount} tasks!`);
      handleResetAndClose();
      router.refresh();
    } catch {
      const message = "Lỗi kết nối khi gửi yêu cầu import. Vui lòng thử lại.";
      setSubmitError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const showSprintSelector = canManageSprint && targetSprints.length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          <Upload className="h-4 w-4" />
          <span>Import Tasks</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Import Tasks hàng loạt (JSON / Markdown)</DialogTitle>
          <DialogDescription>
            Dán trực tiếp hoặc chọn file `.json` / `.md`. Hệ thống sẽ phân tích và kiểm tra lỗi ngay
            lập tức trước khi lưu (tối đa {MAX_BULK_IMPORT_TASKS} tasks/lần).
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          {/* Step 1: Input & Defaults */}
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
                    onClick={() => handleModeChange(tab.id)}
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
                    Nhận diện: {parsedResult.detectedFormat === "json" ? "JSON" : "Markdown"}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.md,.markdown,.txt,application/json,text/markdown"
                  className="hidden"
                  onChange={handleFileChange}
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
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleCopyAiPrompt()}
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  <span>Copy Prompt mẫu cho AI</span>
                </Button>
                {rawText.trim().length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleRawTextChange("")}
                    aria-label="Xóa nội dung"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <Textarea
              value={rawText}
              onChange={(event) => handleRawTextChange(event.target.value)}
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
                  onChange={(event) => setDefaultDeadlineYmd(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="import-default-priority" className="text-xs">
                  Priority mặc định (khi thiếu)
                </Label>
                <Select
                  value={defaultPriority}
                  onValueChange={(value) => setDefaultPriority(value as TaskPriority)}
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
                  <Select value={selectedSprintId} onValueChange={setSelectedSprintId}>
                    <SelectTrigger id="import-target-sprint">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={BACKLOG_VALUE}>Product Backlog (mặc định)</SelectItem>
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

          {/* Alerts */}
          {parsedResult.parseError && parsedResult.rows.length === 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{parsedResult.parseError}</AlertDescription>
            </Alert>
          )}

          {exceedsBatchLimit && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Đang có {visibleRows.length} tasks, vượt giới hạn tối đa {MAX_BULK_IMPORT_TASKS}{" "}
                tasks/lần. Hãy bấm nút X để bỏ bớt hoặc chia thành nhiều lần import.
              </AlertDescription>
            </Alert>
          )}

          {submitError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          {/* Step 2: Live Preview Table */}
          {visibleRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium text-slate-900">
                  Xem trước danh sách ({visibleRows.length} tasks)
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge
                    variant="outline"
                    className="border-emerald-200 bg-emerald-50 text-emerald-700"
                  >
                    Hợp lệ: {validRows.length}
                  </Badge>
                  {errorRows.length > 0 && (
                    <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
                      Lỗi: {errorRows.length}
                    </Badge>
                  )}
                  {removedRowIndices.size > 0 && (
                    <Badge variant="outline" className="text-slate-600">
                      Đã bỏ: {removedRowIndices.size}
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
                      const isDuplicateTitle =
                        row.isValid && duplicateTitleKeys.has(normalizedTitle);

                      return (
                        <TableRow
                          key={row.rowIndex}
                          className={!row.isValid ? "bg-rose-50/70 hover:bg-rose-50" : undefined}
                        >
                          <TableCell className="text-xs text-muted-foreground">
                            {index + 1}
                          </TableCell>
                          <TableCell className="max-w-[260px]">
                            <div
                              className="truncate font-medium text-slate-900"
                              title={row.rawTitle}
                            >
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
                          <TableCell className="text-xs whitespace-nowrap">
                            {formatPreviewDeadline(row.displayDeadline)}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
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
                              onClick={() => handleRemoveRow(row.rowIndex)}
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
          )}
        </div>

        <DialogFooter className="border-t pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isSubmitting}
          >
            Hủy
          </Button>
          <Button type="button" onClick={() => void handleSubmitImport()} disabled={!canSubmit}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang import...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>Import {validRows.length} Tasks</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

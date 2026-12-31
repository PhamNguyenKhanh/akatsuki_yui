"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TaskPriority } from "@prisma/client";
import { AlertCircle, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  TASK_IMPORT_BACKLOG_VALUE,
  TaskImportInputStep,
} from "@/components/tasks/task-import-input-step";
import {
  computeDuplicateTitleKeys,
  TaskImportPreviewStep,
} from "@/components/tasks/task-import-preview-step";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { addDaysToYmd, formatHcmYmd } from "@/lib/timezone";
import type { SprintTargetOptionDTO } from "@/modules/sprints/sprint.types";
import {
  buildAiImportPrompt,
  MAX_BULK_IMPORT_TASKS,
  parseImportInput,
  type ImportFormatMode,
  type ImportTaskPayloadItem,
} from "@/modules/tasks/task-import.parser";

const MAX_CLIENT_FILE_BYTES = 512 * 1024;

interface TaskImportModalProps {
  projectId: string;
  targetSprints?: SprintTargetOptionDTO[];
  canManageSprint?: boolean;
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
  const [selectedSprintId, setSelectedSprintId] = React.useState<string>(TASK_IMPORT_BACKLOG_VALUE);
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

  const duplicateTitleKeys = React.useMemo(
    () => computeDuplicateTitleKeys(visibleRows),
    [visibleRows]
  );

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
      setFormatMode(
        lowerName.endsWith(".json")
          ? "json"
          : lowerName.endsWith(".md") || lowerName.endsWith(".markdown")
            ? "markdown"
            : "auto"
      );
      setRawText(content);
      setRemovedRowIndices(new Set());
      setSubmitError(null);
      toast.success(`Đã đọc file "${file.name}"`);
    };
    reader.onerror = () => toast.error("Không thể đọc nội dung file. Vui lòng thử lại.");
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
    setSelectedSprintId(TASK_IMPORT_BACKLOG_VALUE);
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
        canManageSprint && selectedSprintId !== TASK_IMPORT_BACKLOG_VALUE ? selectedSprintId : null;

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

      const body = (await response.json().catch(() => null)) as {
        data?: { createdCount: number; taskIds: string[] };
        error?: { message?: string };
      } | null;

      if (!response.ok || !body?.data) {
        const message =
          body?.error?.message || "Không thể import danh sách Task. Vui lòng kiểm tra lại dữ liệu.";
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

  function handleDialogOpenChange(nextOpen: boolean) {
    setSubmitError(null);
    setOpen(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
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
          <TaskImportInputStep
            formatMode={formatMode}
            detectedFormat={parsedResult.detectedFormat}
            rawText={rawText}
            defaultDeadlineYmd={defaultDeadlineYmd}
            defaultPriority={defaultPriority}
            selectedSprintId={selectedSprintId}
            targetSprints={targetSprints}
            showSprintSelector={showSprintSelector}
            fileInputRef={fileInputRef}
            onModeChange={handleModeChange}
            onFileChange={handleFileChange}
            onCopyAiPrompt={() => void handleCopyAiPrompt()}
            onRawTextChange={handleRawTextChange}
            onDefaultDeadlineChange={setDefaultDeadlineYmd}
            onDefaultPriorityChange={setDefaultPriority}
            onSelectedSprintChange={setSelectedSprintId}
          />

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

          {visibleRows.length > 0 && (
            <TaskImportPreviewStep
              visibleRows={visibleRows}
              validCount={validRows.length}
              errorCount={errorRows.length}
              removedCount={removedRowIndices.size}
              duplicateTitleKeys={duplicateTitleKeys}
              onRemoveRow={handleRemoveRow}
            />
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

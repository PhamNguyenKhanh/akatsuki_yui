"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileCode2,
  FileText,
  Info,
  ListTodo,
  Loader2,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ExportableTaskStatus,
  TaskExportFormat,
  TaskReviewExportSummary,
} from "@/modules/tasks/task-review-export.schema";

interface ExportSnapshot {
  fileName: string;
  format: TaskExportFormat;
  mimeType: string;
  status: ExportableTaskStatus;
  taskCount: number;
  exportedAt: string;
  content: string;
}

interface ExportBucketState {
  loading: boolean;
  error: string | null;
  emptyMessage: string | null;
  lastExport: ExportSnapshot | null;
  copied: boolean;
}

const INITIAL_BUCKET_STATE: ExportBucketState = {
  loading: false,
  error: null,
  emptyMessage: null,
  lastExport: null,
  copied: false,
};

interface ExportBucketConfig {
  status: ExportableTaskStatus;
  title: string;
  statusLabel: string;
  codeBadge: string;
  description: string;
  loadingLabel: string;
  buttonLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  getCount: (summary: TaskReviewExportSummary) => number;
}

const EXPORT_BUCKETS: readonly ExportBucketConfig[] = [
  {
    status: "TODO",
    title: "Export To Do Tasks",
    statusLabel: "To Do (TODO)",
    codeBadge: "TODO",
    description:
      "Thu thập toàn bộ Task đang ở trạng thái TODO kèm người được giao, mức độ ưu tiên, deadline, estimate, subtasks, dependencies, tài liệu liên quan và ngữ cảnh Project/Sprint.",
    loadingLabel: "Đang thu thập & xuất TODO Tasks...",
    buttonLabel: "Export To Do Tasks",
    icon: ListTodo,
    iconClassName: "text-blue-600",
    getCount: (summary) => summary.todoCount,
  },
  {
    status: "IN_PROGRESS",
    title: "Export In Progress Tasks",
    statusLabel: "In Progress (IN_PROGRESS)",
    codeBadge: "IN_PROGRESS",
    description:
      "Thu thập toàn bộ Task đang thực hiện (IN_PROGRESS) kèm tiến độ, progress notes, subtasks, reference links, dependencies, comments, lịch sử review cũ (nếu có) và lịch sử thay đổi.",
    loadingLabel: "Đang thu thập & xuất IN_PROGRESS Tasks...",
    buttonLabel: "Export In Progress Tasks",
    icon: PlayCircle,
    iconClassName: "text-indigo-600",
    getCount: (summary) => summary.inProgressCount,
  },
  {
    status: "REVIEW",
    title: "Export In Review Tasks",
    statusLabel: "In Review (REVIEW)",
    codeBadge: "REVIEW",
    description:
      "Thu thập toàn bộ Task đang ở trạng thái REVIEW kèm tiến độ, progress notes, reference links, thông tin Review, kết quả Review (Result), comments và toàn bộ lịch sử thay đổi.",
    loadingLabel: "Đang thu thập & xuất REVIEW Tasks...",
    buttonLabel: "Export In Review Tasks",
    icon: ClipboardCheck,
    iconClassName: "text-amber-600",
    getCount: (summary) => summary.reviewCount,
  },
];

function triggerBrowserDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}

export function AdminTaskReviewExportClient({
  initialSummary,
}: {
  initialSummary: TaskReviewExportSummary;
}) {
  const [summary, setSummary] = React.useState<TaskReviewExportSummary>(initialSummary);
  const [projectId, setProjectId] = React.useState<string>(
    initialSummary.filters.projectId ?? "ALL"
  );
  const [includeArchived, setIncludeArchived] = React.useState<boolean>(
    initialSummary.filters.includeArchived
  );
  const [format, setFormat] = React.useState<TaskExportFormat>("json");
  const [refreshingSummary, setRefreshingSummary] = React.useState<boolean>(false);

  const [bucketStates, setBucketStates] = React.useState<
    Record<ExportableTaskStatus, ExportBucketState>
  >({
    TODO: INITIAL_BUCKET_STATE,
    IN_PROGRESS: INITIAL_BUCKET_STATE,
    REVIEW: INITIAL_BUCKET_STATE,
  });

  const updateBucketState = React.useCallback(
    (
      status: ExportableTaskStatus,
      updater: ExportBucketState | ((prev: ExportBucketState) => ExportBucketState)
    ) => {
      setBucketStates((prev) => ({
        ...prev,
        [status]: typeof updater === "function" ? updater(prev[status]) : updater,
      }));
    },
    []
  );

  const fetchSummary = React.useCallback(
    async (nextProjectId: string, nextIncludeArchived: boolean) => {
      setRefreshingSummary(true);
      try {
        const params = new URLSearchParams({
          mode: "summary",
          includeArchived: String(nextIncludeArchived),
        });
        if (nextProjectId !== "ALL") {
          params.set("projectId", nextProjectId);
        }

        const response = await fetch(`/api/v1/admin/task-review-export?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
        });
        const json = await response.json();
        if (!response.ok || !json?.data) {
          throw new Error(json?.error?.message ?? "Không thể tải số lượng Task.");
        }
        setSummary(json.data as TaskReviewExportSummary);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Không thể cập nhật thống kê Task.";
        toast.error(message);
      } finally {
        setRefreshingSummary(false);
      }
    },
    []
  );

  const handleProjectChange = (value: string) => {
    setProjectId(value);
    void fetchSummary(value, includeArchived);
  };

  const handleIncludeArchivedChange = (checked: boolean) => {
    setIncludeArchived(checked);
    void fetchSummary(projectId, checked);
  };

  const handleExport = async (bucket: ExportBucketConfig) => {
    const { status, statusLabel } = bucket;

    updateBucketState(status, (prev) => ({
      ...prev,
      loading: true,
      error: null,
      emptyMessage: null,
      copied: false,
    }));

    try {
      const params = new URLSearchParams({
        status,
        format,
        includeArchived: String(includeArchived),
      });
      if (projectId !== "ALL") {
        params.set("projectId", projectId);
      }

      const response = await fetch(`/api/v1/admin/task-review-export?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });
      const json = await response.json();

      if (!response.ok || !json?.data) {
        throw new Error(json?.error?.message ?? `Không thể export danh sách Task ${statusLabel}.`);
      }

      const data = json.data as ExportSnapshot;

      if (data.taskCount === 0) {
        const emptyText = `Không tìm thấy Task nào ở trạng thái ${statusLabel} phù hợp với bộ lọc hiện tại.`;
        updateBucketState(status, {
          loading: false,
          error: null,
          emptyMessage: emptyText,
          lastExport: null,
          copied: false,
        });
        toast.info(emptyText);
        return;
      }

      triggerBrowserDownload(data.content, data.fileName, data.mimeType);

      updateBucketState(status, {
        loading: false,
        error: null,
        emptyMessage: null,
        lastExport: data,
        copied: false,
      });

      toast.success(
        `Đã xuất thành công ${data.taskCount} Task ${statusLabel} (${data.format.toUpperCase()}).`
      );
      void fetchSummary(projectId, includeArchived);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : `Đã xảy ra lỗi khi export Task ${statusLabel}.`;
      updateBucketState(status, (prev) => ({
        ...prev,
        loading: false,
        error: message,
      }));
      toast.error(message);
    }
  };

  const handleCopyContent = async (status: ExportableTaskStatus) => {
    const bucketState = bucketStates[status];
    if (!bucketState.lastExport) return;

    try {
      await navigator.clipboard.writeText(bucketState.lastExport.content);
      updateBucketState(status, (prev) => ({ ...prev, copied: true }));
      toast.success("Đã sao chép toàn bộ dữ liệu export vào clipboard.");
      window.setTimeout(() => {
        updateBucketState(status, (prev) => ({ ...prev, copied: false }));
      }, 2500);
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động. Vui lòng tải file trực tiếp.");
    }
  };

  const handleRedownload = (status: ExportableTaskStatus) => {
    const bucketState = bucketStates[status];
    if (!bucketState.lastExport) return;
    triggerBrowserDownload(
      bucketState.lastExport.content,
      bucketState.lastExport.fileName,
      bucketState.lastExport.mimeType
    );
  };

  return (
    <div className="space-y-6">
      {/* Filter & Format Controls */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Cấu hình phạm vi & Định dạng xuất</CardTitle>
              <CardDescription>
                Mặc định thu thập toàn bộ Task trong hệ thống (không phân trang, không giới hạn
                assignee).
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchSummary(projectId, includeArchived)}
              disabled={refreshingSummary}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshingSummary ? "animate-spin" : ""}`} />
              Làm mới số lượng
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="export-project-filter">Phạm vi dự án (tùy chọn)</Label>
              <Select value={projectId} onValueChange={handleProjectChange}>
                <SelectTrigger id="export-project-filter">
                  <SelectValue placeholder="Tất cả dự án" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả dự án trong hệ thống</SelectItem>
                  {summary.projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name} ({project.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-format-select">Định dạng đầu ra</Label>
              <Select
                value={format}
                onValueChange={(value) => setFormat(value as TaskExportFormat)}
              >
                <SelectTrigger id="export-format-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="json">JSON có cấu trúc (.json) — Khuyên dùng</SelectItem>
                  <SelectItem value="markdown">Markdown (.md)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(event) => handleIncludeArchivedChange(event.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>Bao gồm Task thuộc dự án đã lưu trữ (Archived)</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Three Independent Export Sections: TODO -> IN_PROGRESS -> REVIEW */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {EXPORT_BUCKETS.map((bucket) => {
          const Icon = bucket.icon;
          const state = bucketStates[bucket.status];
          const count = bucket.getCount(summary);

          return (
            <Card key={bucket.status} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Icon className={`h-5 w-5 shrink-0 ${bucket.iconClassName}`} />
                      {bucket.title}
                    </CardTitle>
                    <CardDescription>{bucket.description}</CardDescription>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-sm font-semibold">
                    {refreshingSummary ? "..." : `${count} Task`}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-4">
                {state.error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Export thất bại</AlertTitle>
                    <AlertDescription>{state.error}</AlertDescription>
                  </Alert>
                )}

                {state.emptyMessage && (
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertTitle>Không có dữ liệu phù hợp</AlertTitle>
                    <AlertDescription>{state.emptyMessage}</AlertDescription>
                  </Alert>
                )}

                {state.lastExport && (
                  <Alert className="border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <AlertTitle>
                      Đã xuất {state.lastExport.taskCount} Task {bucket.codeBadge} thành công
                    </AlertTitle>
                    <AlertDescription className="space-y-2 pt-1 text-xs">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="break-all">
                          Tệp: <code>{state.lastExport.fileName}</code>
                        </span>
                        <span>Thời điểm: {formatDateTime(state.lastExport.exportedAt)}</span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleCopyContent(bucket.status)}
                        >
                          {state.copied ? (
                            <Check className="mr-1.5 h-3.5 w-3.5" />
                          ) : (
                            <Copy className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          {state.copied ? "Đã sao chép" : "Copy nội dung"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleRedownload(bucket.status)}
                        >
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                          Tải lại file
                        </Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>

              <CardFooter className="border-t pt-4">
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void handleExport(bucket)}
                  disabled={state.loading}
                >
                  {state.loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {bucket.loadingLabel}
                    </>
                  ) : (
                    <>
                      {format === "json" ? (
                        <FileCode2 className="mr-2 h-4 w-4" />
                      ) : (
                        <FileText className="mr-2 h-4 w-4" />
                      )}
                      {bucket.buttonLabel} ({format.toUpperCase()})
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

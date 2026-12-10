"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FileText,
  GitBranch,
  GitPullRequest,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  addDaysToYmd,
  formatHcmDateTimeVi,
  formatHcmDateVi,
  formatHcmYmd,
  getHcmIsoWeekStartYmd,
} from "@/lib/timezone";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import {
  CONVENTIONAL_PR_GROUP_KEYS,
  CONVENTIONAL_PR_GROUP_META,
  type WeeklyReportPayloadDTO,
} from "@/modules/reports/weekly-report.parser";
import type {
  GeneratedWeeklyReportPreviewDTO,
  SavedWeeklyReportDTO,
} from "@/modules/reports/weekly-report.service";

export interface ActiveSprintDateRangeOption {
  name: string;
  startDateYmd: string;
  endDateYmd: string;
}

interface WeeklyReportTabProps {
  projectId: string;
  projectName: string;
  isAdmin: boolean;
  isReadOnly: boolean;
  initialReports: SavedWeeklyReportDTO[];
  activeSprintRange?: ActiveSprintDateRangeOption | null;
}

const BRANCH_PRESETS = [
  { value: "dev", label: "dev" },
  { value: "function", label: "function" },
  { value: "test", label: "test" },
  { value: "main", label: "main" },
  { value: "ALL", label: "Tất cả nhánh" },
] as const;

function downloadMarkdownFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function slugifyFilePart(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "project"
  );
}

export function WeeklyReportTab({
  projectId,
  projectName,
  isAdmin,
  isReadOnly,
  initialReports,
  activeSprintRange = null,
}: WeeklyReportTabProps) {
  const todayYmd = React.useMemo(() => formatHcmYmd(new Date()), []);
  const defaultFromYmd = React.useMemo(() => addDaysToYmd(todayYmd, -6), [todayYmd]);

  const [reports, setReports] = usePropSyncedState<SavedWeeklyReportDTO[]>(initialReports);
  const [selectedReportId, setSelectedReportId] = usePropSyncedState<string>(
    initialReports[0]?.id ?? ""
  );
  const [viewerTab, setViewerTab] = React.useState<"markdown" | "zalo">("markdown");
  const [copiedMdId, setCopiedMdId] = React.useState<string | null>(null);

  // Admin Generator filter state
  const [fromYmd, setFromYmd] = React.useState<string>(defaultFromYmd);
  const [toYmd, setToYmd] = React.useState<string>(todayYmd);
  const [baseBranch, setBaseBranch] = React.useState<string>("dev");
  const [excludePromotionMerges, setExcludePromotionMerges] = React.useState<boolean>(true);
  const [generating, setGenerating] = React.useState<boolean>(false);
  const [generateError, setGenerateError] = React.useState<string | null>(null);

  // Admin Editor / Draft composer state
  const [editorOpen, setEditorOpen] = React.useState<boolean>(false);
  const [editingReportId, setEditingReportId] = React.useState<string | null>(null);
  const [editorTitle, setEditorTitle] = React.useState<string>("");
  const [editorFromDate, setEditorFromDate] = React.useState<string>(defaultFromYmd);
  const [editorToDate, setEditorToDate] = React.useState<string>(todayYmd);
  const [editorBranch, setEditorBranch] = React.useState<string>("dev");
  const [editorMarkdown, setEditorMarkdown] = React.useState<string>("");
  const [editorZalo, setEditorZalo] = React.useState<string>("");
  const [editorPayload, setEditorPayload] = React.useState<WeeklyReportPayloadDTO | null>(null);
  const [editorFormatTab, setEditorFormatTab] = React.useState<"markdown" | "zalo">("markdown");
  const [savingAction, setSavingAction] = React.useState<"draft" | "publish" | "update" | null>(
    null
  );
  const [busyReportActionId, setBusyReportActionId] = React.useState<string | null>(null);

  const selectedReport = reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  async function handleCopyMarkdown(content: string, keyId: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMdId(keyId);
      toast.success("Đã sao chép nội dung Báo cáo Markdown.");
      window.setTimeout(() => {
        setCopiedMdId((prev) => (prev === keyId ? null : prev));
      }, 1500);
    } catch {
      toast.error("Không thể sao chép tự động, vui lòng copy thủ công.");
    }
  }

  function applyQuickDatePreset(kind: "last7d" | "thisWeek" | "lastWeek" | "activeSprint") {
    if (kind === "last7d") {
      setFromYmd(addDaysToYmd(todayYmd, -6));
      setToYmd(todayYmd);
    } else if (kind === "thisWeek") {
      const monday = getHcmIsoWeekStartYmd(todayYmd);
      setFromYmd(monday);
      setToYmd(todayYmd);
    } else if (kind === "lastWeek") {
      const thisMonday = getHcmIsoWeekStartYmd(todayYmd);
      const lastMonday = addDaysToYmd(thisMonday, -7);
      const lastSunday = addDaysToYmd(thisMonday, -1);
      setFromYmd(lastMonday);
      setToYmd(lastSunday);
    } else if (kind === "activeSprint" && activeSprintRange) {
      setFromYmd(activeSprintRange.startDateYmd);
      setToYmd(activeSprintRange.endDateYmd <= todayYmd ? activeSprintRange.endDateYmd : todayYmd);
    }
  }

  async function handleGenerateFromGitHub() {
    if (!isAdmin || isReadOnly) return;
    setGenerateError(null);
    setGenerating(true);

    try {
      const params = new URLSearchParams({
        mode: "generate",
        from: fromYmd,
        to: toYmd,
        baseBranch: baseBranch.trim() || "dev",
        excludePromotionMerges: String(excludePromotionMerges),
      });

      const response = await fetch(
        `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly?${params.toString()}`,
        { method: "GET", cache: "no-store" }
      );
      const json = await response.json();

      if (!response.ok || json.error) {
        const msg = json.error?.message ?? "Không thể tổng hợp Báo cáo tuần.";
        setGenerateError(msg);
        toast.error(msg);
        return;
      }

      const data = json.data as GeneratedWeeklyReportPreviewDTO;
      setEditingReportId(null);
      setEditorTitle(data.defaultTitle);
      setEditorFromDate(data.fromDate);
      setEditorToDate(data.toDate);
      setEditorBranch(data.baseBranch);
      setEditorMarkdown(data.markdownReport);
      setEditorZalo(data.zaloReport);
      setEditorPayload(data.payload);
      setEditorFormatTab("markdown");
      setEditorOpen(true);

      toast.success(
        "Đã tổng hợp xong bản xem trước! Chỉ mình Admin đang thấy bản này cho tới khi bạn bấm Công khai."
      );
    } catch {
      setGenerateError("Không thể kết nối máy chủ để tổng hợp dữ liệu.");
      toast.error("Không thể kết nối máy chủ để tổng hợp dữ liệu.");
    } finally {
      setGenerating(false);
    }
  }

  function handleLoadReportIntoEditor(report: SavedWeeklyReportDTO) {
    setEditingReportId(report.id);
    setEditorTitle(report.title);
    setEditorFromDate(report.fromDate);
    setEditorToDate(report.toDate);
    setEditorBranch(report.baseBranch);
    setEditorMarkdown(report.markdownContent);
    setEditorZalo(report.zaloContent);
    setEditorPayload(report.reportPayload);
    setEditorFormatTab("markdown");
    setEditorOpen(true);
  }

  async function handleSaveReport(targetStatus: "DRAFT" | "PUBLISHED") {
    if (!isAdmin || isReadOnly) return;
    if (!editorTitle.trim() || !editorMarkdown.trim() || !editorZalo.trim()) {
      toast.error("Vui lòng giữ đầy đủ Tiêu đề, nội dung Markdown và nội dung Zalo.");
      return;
    }

    setSavingAction(
      editingReportId ? "update" : targetStatus === "PUBLISHED" ? "publish" : "draft"
    );

    try {
      if (editingReportId) {
        const response = await fetch(
          `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly/${encodeURIComponent(editingReportId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: editorTitle.trim(),
              status: targetStatus,
              markdownContent: editorMarkdown,
              zaloContent: editorZalo,
              ...(editorPayload ? { reportPayload: editorPayload } : {}),
            }),
          }
        );
        const json = await response.json();
        if (!response.ok || json.error) {
          toast.error(json.error?.message ?? "Không thể cập nhật Báo cáo tuần.");
          return;
        }
        const updated = json.data as SavedWeeklyReportDTO;
        setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setSelectedReportId(updated.id);
        setEditorOpen(false);
        setEditingReportId(null);
        toast.success(
          targetStatus === "PUBLISHED"
            ? "Đã cập nhật và công khai Báo cáo tuần cho cả Project cùng xem!"
            : "Đã lưu bản nháp Báo cáo tuần (chỉ Admin xem được)."
        );
      } else {
        const response = await fetch(
          `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: editorTitle.trim(),
              fromDate: editorFromDate,
              toDate: editorToDate,
              baseBranch: editorBranch,
              status: targetStatus,
              markdownContent: editorMarkdown,
              zaloContent: editorZalo,
              reportPayload: editorPayload ?? {},
            }),
          }
        );
        const json = await response.json();
        if (!response.ok || json.error) {
          toast.error(json.error?.message ?? "Không thể lưu Báo cáo tuần.");
          return;
        }
        const created = json.data as SavedWeeklyReportDTO;
        setReports((prev) => [created, ...prev]);
        setSelectedReportId(created.id);
        setEditorOpen(false);
        toast.success(
          targetStatus === "PUBLISHED"
            ? "Đã công khai Báo cáo tuần lên trang Report cho mọi thành viên cùng xem!"
            : "Đã lưu bản nháp riêng cho Admin."
        );
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu Báo cáo tuần.");
    } finally {
      setSavingAction(null);
    }
  }

  async function handleTogglePublishStatus(report: SavedWeeklyReportDTO) {
    if (!isAdmin || isReadOnly) return;
    const nextStatus = report.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setBusyReportActionId(report.id);

    try {
      const response = await fetch(
        `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly/${encodeURIComponent(report.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const json = await response.json();
      if (!response.ok || json.error) {
        toast.error(json.error?.message ?? "Không thể thay đổi trạng thái công khai.");
        return;
      }
      const updated = json.data as SavedWeeklyReportDTO;
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(
        nextStatus === "PUBLISHED"
          ? `Đã công khai "${updated.title}" cho mọi thành viên trong Project!`
          : `Đã gỡ công khai "${updated.title}" về trạng thái Nháp (chỉ Admin thấy).`
      );
    } catch {
      toast.error("Không thể kết nối máy chủ.");
    } finally {
      setBusyReportActionId(null);
    }
  }

  async function handleDeleteReport(reportId: string) {
    if (!isAdmin || isReadOnly) return;
    setBusyReportActionId(reportId);

    try {
      const response = await fetch(
        `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly/${encodeURIComponent(reportId)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok || json.error) {
        toast.error(json.error?.message ?? "Không thể xóa Báo cáo tuần.");
        return;
      }

      const remaining = reports.filter((item) => item.id !== reportId);
      setReports(remaining);
      if (selectedReportId === reportId) {
        setSelectedReportId(remaining[0]?.id ?? "");
      }
      if (editingReportId === reportId) {
        setEditorOpen(false);
        setEditingReportId(null);
      }
      toast.success("Đã xóa Báo cáo tuần.");
    } catch {
      toast.error("Không thể kết nối máy chủ khi xóa Báo cáo tuần.");
    } finally {
      setBusyReportActionId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* ADMIN-ONLY GENERATOR & COMPOSER */}
      {isAdmin && (
        <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Bảng điều khiển Admin — Tổng hợp Báo cáo Tuần (GitHub API + DB)
                  </CardTitle>
                  <Badge variant="secondary" className="gap-1 text-xs">
                    <Lock className="h-3 w-3" />
                    Chỉ Admin mới thấy mục tạo này
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  Chỉ một mình Admin mới gọi GitHub API để bảo vệ tuyệt đối quota{" "}
                  <code>GITHUB_TOKEN</code>. Bản tổng hợp mới chỉ hiển thị riêng cho bạn rà soát và
                  chỉnh sửa; khi bạn bấm <strong>Công khai</strong> thì các thành viên &amp; Giảng
                  viên mới xem được.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {isReadOnly ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Project đã lưu trữ (Archived · Chỉ đọc)</AlertTitle>
                <AlertDescription>
                  Không thể tạo hoặc chỉnh sửa Báo cáo tuần mới trên Project đã đóng băng, nhưng
                  toàn bộ báo cáo đã lưu bên dưới vẫn xem và tải về bình thường.
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <div className="space-y-3 rounded-xl border border-border bg-background/85 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Chọn nhanh kỳ báo cáo:
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => applyQuickDatePreset("last7d")}
                    >
                      7 ngày qua
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => applyQuickDatePreset("thisWeek")}
                    >
                      Tuần này (T2 → nay)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => applyQuickDatePreset("lastWeek")}
                    >
                      Tuần trước (T2 → CN)
                    </Button>
                    {activeSprintRange ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => applyQuickDatePreset("activeSprint")}
                      >
                        Sprint đang chạy ({activeSprintRange.name})
                      </Button>
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1">
                      <Label htmlFor="weekly-from" className="text-xs">
                        Từ ngày (HCM)
                      </Label>
                      <Input
                        id="weekly-from"
                        type="date"
                        value={fromYmd}
                        onChange={(e) => setFromYmd(e.target.value)}
                        disabled={generating}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="weekly-to" className="text-xs">
                        Đến ngày (HCM)
                      </Label>
                      <Input
                        id="weekly-to"
                        type="date"
                        value={toYmd}
                        onChange={(e) => setToYmd(e.target.value)}
                        disabled={generating}
                      />
                    </div>

                    <div className="space-y-1 lg:col-span-2">
                      <Label htmlFor="weekly-branch" className="text-xs">
                        Nhánh đích trên GitHub (baseBranch)
                      </Label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {BRANCH_PRESETS.map((preset) => (
                          <Button
                            key={preset.value}
                            type="button"
                            size="sm"
                            variant={baseBranch === preset.value ? "default" : "outline"}
                            className="h-8 px-2.5 text-xs"
                            onClick={() => setBaseBranch(preset.value)}
                            disabled={generating}
                          >
                            <GitBranch className="mr-1 h-3 w-3" />
                            {preset.label}
                          </Button>
                        ))}
                        <Input
                          id="weekly-branch"
                          value={baseBranch}
                          onChange={(e) => setBaseBranch(e.target.value)}
                          placeholder="Tên nhánh khác..."
                          className="h-8 w-36 text-xs"
                          disabled={generating}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={excludePromotionMerges}
                        onChange={(e) => setExcludePromotionMerges(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 accent-primary"
                      />
                      <span>
                        Tự động ẩn các PR gộp nhánh phát hành nội bộ (vd:{" "}
                        <code>function → dev → test → main</code>)
                      </span>
                    </label>

                    <Button
                      type="button"
                      onClick={() => void handleGenerateFromGitHub()}
                      disabled={generating || !fromYmd || !toYmd}
                      className="gap-1.5"
                    >
                      {generating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <GitPullRequest className="h-4 w-4" />
                      )}
                      <span>Tổng hợp từ GitHub &amp; DB</span>
                    </Button>
                  </div>

                  {generateError ? (
                    <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {generateError}
                    </p>
                  ) : null}
                </div>

                {/* ADMIN PREVIEW & DUAL-FORMAT EDITOR */}
                {editorOpen && (
                  <div className="space-y-4 rounded-xl border-2 border-primary/40 bg-background p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-foreground">
                            {editingReportId
                              ? "✏️ Chỉnh sửa Báo cáo Tuần"
                              : "✨ Bản xem trước vừa tổng hợp (Chỉ mình Admin đang thấy)"}
                          </h3>
                          <Badge variant="outline" className="text-xs">
                            {formatHcmDateVi(editorFromDate)} – {formatHcmDateVi(editorToDate)} ·
                            nhánh {editorBranch}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Bạn có thể sửa tay trực tiếp nội dung Markdown hoặc Zalo bên dưới trước
                          khi Lưu nháp hoặc Công khai lên trang Report.
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditorOpen(false);
                          setEditingReportId(null);
                        }}
                      >
                        Đóng khung soạn thảo
                      </Button>
                    </div>

                    {editorPayload?.github.notice ? (
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Trạng thái kết nối GitHub Repository</AlertTitle>
                        <AlertDescription>{editorPayload.github.notice}</AlertDescription>
                      </Alert>
                    ) : null}

                    {editorPayload ? (
                      <div className="flex flex-wrap gap-2 text-xs">
                        <Badge variant="secondary">
                          ✅ {editorPayload.tasks.stats.completedCount} Task DONE (
                          {editorPayload.tasks.stats.completedPlannedEstimateHours}h estimate)
                        </Badge>
                        <Badge variant="secondary">
                          🔄 {editorPayload.tasks.stats.inProgressCount} Đang làm · 👀{" "}
                          {editorPayload.tasks.stats.reviewCount} Chờ Review
                        </Badge>
                        <Badge variant="secondary">
                          🔀 {editorPayload.github.totalMergedCount} GitHub PR đã merge
                        </Badge>
                        {editorPayload.github.excludedPromotionCount > 0 ? (
                          <Badge variant="outline">
                            Đã lọc gọn {editorPayload.github.excludedPromotionCount} PR merge nhánh
                            nội bộ
                          </Badge>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <Label htmlFor="weekly-editor-title" className="text-xs">
                        Tiêu đề hiển thị trên trang Báo cáo *
                      </Label>
                      <Input
                        id="weekly-editor-title"
                        value={editorTitle}
                        onChange={(e) => setEditorTitle(e.target.value)}
                        maxLength={200}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant={editorFormatTab === "markdown" ? "default" : "outline"}
                            className="h-8 text-xs"
                            onClick={() => setEditorFormatTab("markdown")}
                          >
                            📄 Soạn thảo Markdown (Gửi Giảng viên)
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={editorFormatTab === "zalo" ? "default" : "outline"}
                            className="h-8 text-xs"
                            onClick={() => setEditorFormatTab("zalo")}
                          >
                            💬 Soạn thảo định dạng Zalo
                          </Button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => void handleCopyMarkdown(editorMarkdown, "editor")}
                          >
                            {copiedMdId === "editor" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>Copy Markdown</span>
                          </Button>
                          <CopyZaloButton
                            getText={() => editorZalo}
                            label="Copy Zalo"
                            size="sm"
                            className="h-8 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() =>
                              downloadMarkdownFile(
                                `bao-cao-tuan-${slugifyFilePart(projectName)}-${editorFromDate}-${editorToDate}.md`,
                                editorMarkdown
                              )
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Tải .md</span>
                          </Button>
                        </div>
                      </div>

                      {editorFormatTab === "markdown" ? (
                        <Textarea
                          value={editorMarkdown}
                          onChange={(e) => setEditorMarkdown(e.target.value)}
                          rows={16}
                          className="font-mono text-xs leading-relaxed"
                          aria-label="Nội dung báo cáo Markdown"
                        />
                      ) : (
                        <Textarea
                          value={editorZalo}
                          onChange={(e) => setEditorZalo(e.target.value)}
                          rows={14}
                          className="font-sans text-xs leading-relaxed"
                          aria-label="Nội dung báo cáo Zalo"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={savingAction !== null}
                        onClick={() => void handleSaveReport("DRAFT")}
                        className="gap-1.5"
                      >
                        {savingAction === "draft" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        <span>Lưu Nháp (Chỉ Admin thấy)</span>
                      </Button>

                      <Button
                        type="button"
                        disabled={savingAction !== null}
                        onClick={() => void handleSaveReport("PUBLISHED")}
                        className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                      >
                        {savingAction === "publish" || savingAction === "update" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Globe className="h-4 w-4" />
                        )}
                        <span>Công khai lên trang Report cho mọi người xem</span>
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* PUBLISHED / SAVED WEEKLY REPORTS BOARD (SHARED VIEW FOR EVERYONE) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4 text-primary" />
                <span>
                  {isAdmin
                    ? `Danh sách Báo cáo Tuần của Project (${reports.length})`
                    : `Báo cáo Tiến độ Tuần đã Công khai (${reports.length})`}
                </span>
              </CardTitle>
              <CardDescription>
                {isAdmin
                  ? "Các bản Đã công khai sẽ hiển thị cho toàn bộ thành viên và Giảng viên của Project. Các bản Nháp chỉ hiển thị với Admin."
                  : "Bản tổng hợp tiến độ công việc và Pull Requests hàng tuần đã được Admin kiểm duyệt và công khai."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {reports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-muted-foreground/60" />
              <p className="mt-2 text-sm font-medium text-foreground">
                {isAdmin
                  ? "Chưa có Báo cáo tuần nào được lưu cho Project này."
                  : "Chưa có Báo cáo tuần nào được Admin công khai cho Project này."}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {isAdmin
                  ? "Hãy chọn khoảng ngày ở khung phía trên và bấm 'Tổng hợp từ GitHub & DB' để tạo bản đầu tiên."
                  : "Khi Admin tổng hợp và bấm Công khai báo cáo tuần mới, nội dung chi tiết sẽ xuất hiện tại đây."}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Sidebar: Week Selector */}
              <div className="space-y-2 lg:col-span-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Chọn kỳ báo cáo ({reports.length})
                </p>
                <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                  {reports.map((item) => {
                    const isSelected = selectedReport?.id === item.id;
                    const isPublished = item.status === "PUBLISHED";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedReportId(item.id)}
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

              {/* Right Content: Selected Weekly Report Detail */}
              {selectedReport && (
                <div className="space-y-5 lg:col-span-8">
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/25 p-4 sm:flex-row sm:items-start">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-foreground">
                          {selectedReport.title}
                        </h3>
                        {selectedReport.status === "PUBLISHED" ? (
                          <Badge className="gap-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Đã công khai
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 border-amber-400 text-amber-700 dark:text-amber-300"
                          >
                            <Lock className="h-3 w-3" />
                            Bản nháp (Chỉ Admin thấy)
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Kỳ: <strong>{formatHcmDateVi(selectedReport.fromDate)}</strong> –{" "}
                        <strong>{formatHcmDateVi(selectedReport.toDate)}</strong> · Nhánh GitHub:{" "}
                        <code>{selectedReport.baseBranch}</code>
                        {selectedReport.publishedAt
                          ? ` · Công khai lúc ${formatHcmDateTimeVi(selectedReport.publishedAt)}`
                          : ` · Cập nhật lúc ${formatHcmDateTimeVi(selectedReport.updatedAt)}`}
                      </p>
                    </div>

                    {/* Copy / Download buttons for all authorized readers */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() =>
                          void handleCopyMarkdown(selectedReport.markdownContent, selectedReport.id)
                        }
                      >
                        {copiedMdId === selectedReport.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Copy Markdown</span>
                      </Button>

                      <CopyZaloButton
                        getText={() => selectedReport.zaloContent}
                        label="Copy Zalo"
                        size="sm"
                        className="h-8 text-xs"
                      />

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() =>
                          downloadMarkdownFile(
                            `bao-cao-tuan-${slugifyFilePart(projectName)}-${selectedReport.fromDate}-${selectedReport.toDate}.md`,
                            selectedReport.markdownContent
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Tải .md</span>
                      </Button>
                    </div>
                  </div>

                  {/* Admin Controls on Selected Saved Report */}
                  {isAdmin && !isReadOnly && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Quản trị báo cáo này:
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1.5 text-xs"
                          disabled={busyReportActionId === selectedReport.id}
                          onClick={() => handleLoadReportIntoEditor(selectedReport)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Sửa nội dung</span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant={selectedReport.status === "PUBLISHED" ? "outline" : "default"}
                          className={cn(
                            "h-8 gap-1.5 text-xs",
                            selectedReport.status !== "PUBLISHED" &&
                              "bg-emerald-600 text-white hover:bg-emerald-700"
                          )}
                          disabled={busyReportActionId === selectedReport.id}
                          onClick={() => void handleTogglePublishStatus(selectedReport)}
                        >
                          {busyReportActionId === selectedReport.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : selectedReport.status === "PUBLISHED" ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Globe className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {selectedReport.status === "PUBLISHED"
                              ? "Gỡ công khai (Về Nháp)"
                              : "Công khai cho mọi người"}
                          </span>
                        </Button>

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="h-8 gap-1.5 text-xs"
                              disabled={busyReportActionId === selectedReport.id}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Xóa</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                Xóa báo cáo &ldquo;{selectedReport.title}&rdquo;?
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                Báo cáo tuần này sẽ bị xóa vĩnh viễn khỏi trang Báo cáo của Project.
                                Thao tác này không ảnh hưởng tới dữ liệu Task hay GitHub.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Hủy</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => void handleDeleteReport(selectedReport.id)}
                              >
                                Xác nhận xóa
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  )}

                  {/* Snapshot KPI Strip & Merged PR Links */}
                  {selectedReport.reportPayload?.tasks?.stats && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-lg border border-border bg-card p-3">
                        <p className="text-[11px] text-muted-foreground">Task hoàn thành</p>
                        <p className="mt-1 text-lg font-bold text-emerald-600">
                          {selectedReport.reportPayload.tasks.stats.completedCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-3">
                        <p className="text-[11px] text-muted-foreground">Giờ ước lượng đã chốt</p>
                        <p className="mt-1 text-lg font-bold text-foreground">
                          {selectedReport.reportPayload.tasks.stats.completedPlannedEstimateHours}h
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-3">
                        <p className="text-[11px] text-muted-foreground">Đang làm / Chờ Review</p>
                        <p className="mt-1 text-lg font-bold text-sky-600">
                          {selectedReport.reportPayload.tasks.stats.inProgressCount} /{" "}
                          {selectedReport.reportPayload.tasks.stats.reviewCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-3">
                        <p className="text-[11px] text-muted-foreground">GitHub Merged PRs</p>
                        <p className="mt-1 text-lg font-bold text-purple-600">
                          {selectedReport.reportPayload.github.totalMergedCount}
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedReport.reportPayload &&
                    selectedReport.reportPayload.github.totalMergedCount > 0 && (
                      <div className="space-y-2.5 rounded-xl border border-border bg-card p-4">
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          <GitPullRequest className="h-3.5 w-3.5" />
                          Danh sách Pull Requests đã Merge trong kỳ (
                          {selectedReport.reportPayload.github.totalMergedCount})
                        </h4>
                        <div className="space-y-3">
                          {CONVENTIONAL_PR_GROUP_KEYS.map((groupKey) => {
                            const items =
                              selectedReport.reportPayload?.github.groups?.[groupKey] ?? [];
                            if (items.length === 0) return null;
                            const meta = CONVENTIONAL_PR_GROUP_META[groupKey];
                            return (
                              <div key={groupKey} className="space-y-1">
                                <p className="text-xs font-semibold text-foreground">
                                  {meta.emoji} {meta.label} ({items.length})
                                </p>
                                <ul className="space-y-1 pl-1">
                                  {items.map((pr) => (
                                    <li
                                      key={pr.number}
                                      className="flex flex-wrap items-center gap-1.5 text-xs"
                                    >
                                      <a
                                        href={pr.htmlUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-0.5 font-mono font-medium text-primary hover:underline"
                                      >
                                        #{pr.number}
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                      <span className="text-foreground">{pr.title}</span>
                                      <span className="text-muted-foreground">
                                        (@{pr.authorLogin} · {pr.mergedDateVi})
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Formatted Text Viewer (Markdown vs Zalo) */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={viewerTab === "markdown" ? "default" : "outline"}
                        className="h-8 text-xs"
                        onClick={() => setViewerTab("markdown")}
                      >
                        📄 Bản Báo cáo đầy đủ (Markdown)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={viewerTab === "zalo" ? "default" : "outline"}
                        className="h-8 text-xs"
                        onClick={() => setViewerTab("zalo")}
                      >
                        💬 Bản tóm tắt gửi Zalo
                      </Button>
                    </div>

                    <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/30 p-4 font-mono text-xs leading-relaxed text-foreground">
                      {viewerTab === "markdown"
                        ? selectedReport.markdownContent
                        : selectedReport.zaloContent}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

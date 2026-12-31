"use client";

import * as React from "react";
import { toast } from "sonner";
import type {
  ActiveSprintDateRangeOption,
  WeeklyDatePresetKind,
  WeeklyFormatTab,
  WeeklySavingAction,
} from "@/components/reports/weekly-report-utils";
import { addDaysToYmd, formatHcmYmd, getHcmIsoWeekStartYmd } from "@/lib/timezone";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import type { WeeklyReportPayloadDTO } from "@/modules/reports/weekly-report.parser";
import type {
  GeneratedWeeklyReportPreviewDTO,
  SavedWeeklyReportDTO,
} from "@/modules/reports/weekly-report.service";

interface UseWeeklyReportStateOptions {
  projectId: string;
  isAdmin: boolean;
  isReadOnly: boolean;
  initialReports: SavedWeeklyReportDTO[];
  activeSprintRange: ActiveSprintDateRangeOption | null;
}

export function useWeeklyReportState({
  projectId,
  isAdmin,
  isReadOnly,
  initialReports,
  activeSprintRange,
}: UseWeeklyReportStateOptions) {
  const todayYmd = React.useMemo(() => formatHcmYmd(new Date()), []);
  const defaultFromYmd = React.useMemo(() => addDaysToYmd(todayYmd, -6), [todayYmd]);

  const [reports, setReports] = usePropSyncedState<SavedWeeklyReportDTO[]>(initialReports);
  const [selectedReportId, setSelectedReportId] = usePropSyncedState<string>(
    initialReports[0]?.id ?? ""
  );
  const [viewerTab, setViewerTab] = React.useState<WeeklyFormatTab>("markdown");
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
  const [editorFormatTab, setEditorFormatTab] = React.useState<WeeklyFormatTab>("markdown");
  const [savingAction, setSavingAction] = React.useState<WeeklySavingAction>(null);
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

  function applyQuickDatePreset(kind: WeeklyDatePresetKind) {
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

  function handleCloseEditor() {
    setEditorOpen(false);
    setEditingReportId(null);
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
      const endpoint = editingReportId
        ? `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly/${encodeURIComponent(editingReportId)}`
        : `/api/v1/projects/${encodeURIComponent(projectId)}/reports/weekly`;
      const method = editingReportId ? "PATCH" : "POST";
      const payload = editingReportId
        ? {
            title: editorTitle.trim(),
            status: targetStatus,
            markdownContent: editorMarkdown,
            zaloContent: editorZalo,
            ...(editorPayload ? { reportPayload: editorPayload } : {}),
          }
        : {
            title: editorTitle.trim(),
            fromDate: editorFromDate,
            toDate: editorToDate,
            baseBranch: editorBranch,
            status: targetStatus,
            markdownContent: editorMarkdown,
            zaloContent: editorZalo,
            reportPayload: editorPayload ?? {},
          };

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();

      if (!response.ok || json.error) {
        toast.error(
          json.error?.message ??
            (editingReportId ? "Không thể cập nhật Báo cáo tuần." : "Không thể lưu Báo cáo tuần.")
        );
        return;
      }

      const saved = json.data as SavedWeeklyReportDTO;
      if (editingReportId) {
        setReports((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
        setSelectedReportId(saved.id);
        setEditorOpen(false);
        setEditingReportId(null);
        toast.success(
          targetStatus === "PUBLISHED"
            ? "Đã cập nhật và công khai Báo cáo tuần cho cả Project cùng xem!"
            : "Đã lưu bản nháp Báo cáo tuần (chỉ Admin xem được)."
        );
      } else {
        setReports((prev) => [saved, ...prev]);
        setSelectedReportId(saved.id);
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

  return {
    reports,
    selectedReport,
    setSelectedReportId,
    viewerTab,
    setViewerTab,
    copiedMdId,
    fromYmd,
    setFromYmd,
    toYmd,
    setToYmd,
    baseBranch,
    setBaseBranch,
    excludePromotionMerges,
    setExcludePromotionMerges,
    generating,
    generateError,
    editorOpen,
    editingReportId,
    editorTitle,
    setEditorTitle,
    editorFromDate,
    editorToDate,
    editorBranch,
    editorMarkdown,
    setEditorMarkdown,
    editorZalo,
    setEditorZalo,
    editorPayload,
    editorFormatTab,
    setEditorFormatTab,
    savingAction,
    busyReportActionId,
    handleCopyMarkdown,
    applyQuickDatePreset,
    handleGenerateFromGitHub,
    handleLoadReportIntoEditor,
    handleCloseEditor,
    handleSaveReport,
    handleTogglePublishStatus,
    handleDeleteReport,
  };
}

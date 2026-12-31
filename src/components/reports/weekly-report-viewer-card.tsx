"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  GitPullRequest,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Trash2,
} from "lucide-react";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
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
import {
  downloadMarkdownFile,
  slugifyFilePart,
  type WeeklyFormatTab,
} from "@/components/reports/weekly-report-utils";
import { formatHcmDateTimeVi, formatHcmDateVi } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import {
  CONVENTIONAL_PR_GROUP_KEYS,
  CONVENTIONAL_PR_GROUP_META,
} from "@/modules/reports/weekly-report.parser";
import type { SavedWeeklyReportDTO } from "@/modules/reports/weekly-report.service";

interface WeeklyReportViewerCardProps {
  projectName: string;
  selectedReport: SavedWeeklyReportDTO;
  isAdmin: boolean;
  isReadOnly: boolean;
  viewerTab: WeeklyFormatTab;
  copiedMdId: string | null;
  busyReportActionId: string | null;
  onViewerTabChange: (tab: WeeklyFormatTab) => void;
  onCopyMarkdown: (content: string, keyId: string) => void;
  onEdit: (report: SavedWeeklyReportDTO) => void;
  onTogglePublishStatus: (report: SavedWeeklyReportDTO) => void;
  onDelete: (reportId: string) => void;
}

export function WeeklyReportViewerCard({
  projectName,
  selectedReport,
  isAdmin,
  isReadOnly,
  viewerTab,
  copiedMdId,
  busyReportActionId,
  onViewerTabChange,
  onCopyMarkdown,
  onEdit,
  onTogglePublishStatus,
  onDelete,
}: WeeklyReportViewerCardProps) {
  return (
    <div className="space-y-5 lg:col-span-8">
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/25 p-4 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-foreground">{selectedReport.title}</h3>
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
            onClick={() => onCopyMarkdown(selectedReport.markdownContent, selectedReport.id)}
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
          <span className="text-xs font-medium text-muted-foreground">Quản trị báo cáo này:</span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
              disabled={busyReportActionId === selectedReport.id}
              onClick={() => onEdit(selectedReport)}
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
              onClick={() => onTogglePublishStatus(selectedReport)}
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
                    Báo cáo tuần này sẽ bị xóa vĩnh viễn khỏi trang Báo cáo của Project. Thao tác
                    này không ảnh hưởng tới dữ liệu Task hay GitHub.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Hủy</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(selectedReport.id)}>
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

      {selectedReport.reportPayload && selectedReport.reportPayload.github.totalMergedCount > 0 && (
        <div className="space-y-2.5 rounded-xl border border-border bg-card p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <GitPullRequest className="h-3.5 w-3.5" />
            Danh sách Pull Requests đã Merge trong kỳ (
            {selectedReport.reportPayload.github.totalMergedCount})
          </h4>
          <div className="space-y-3">
            {CONVENTIONAL_PR_GROUP_KEYS.map((groupKey) => {
              const items = selectedReport.reportPayload?.github.groups?.[groupKey] ?? [];
              if (items.length === 0) return null;
              const meta = CONVENTIONAL_PR_GROUP_META[groupKey];
              return (
                <div key={groupKey} className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">
                    {meta.emoji} {meta.label} ({items.length})
                  </p>
                  <ul className="space-y-1 pl-1">
                    {items.map((pr) => (
                      <li key={pr.number} className="flex flex-wrap items-center gap-1.5 text-xs">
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
            onClick={() => onViewerTabChange("markdown")}
          >
            📄 Bản Báo cáo đầy đủ (Markdown)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewerTab === "zalo" ? "default" : "outline"}
            className="h-8 text-xs"
            onClick={() => onViewerTabChange("zalo")}
          >
            💬 Bản tóm tắt gửi Zalo
          </Button>
        </div>

        <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/30 p-4 font-mono text-xs leading-relaxed text-foreground">
          {viewerTab === "markdown" ? selectedReport.markdownContent : selectedReport.zaloContent}
        </pre>
      </div>
    </div>
  );
}

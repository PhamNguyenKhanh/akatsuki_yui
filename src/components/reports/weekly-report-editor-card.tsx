"use client";

import * as React from "react";
import { AlertCircle, Check, Copy, Download, Globe, Loader2, Save } from "lucide-react";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  downloadMarkdownFile,
  slugifyFilePart,
  type WeeklyFormatTab,
  type WeeklySavingAction,
} from "@/components/reports/weekly-report-utils";
import { formatHcmDateVi } from "@/lib/timezone";
import type { WeeklyReportPayloadDTO } from "@/modules/reports/weekly-report.parser";

interface WeeklyReportEditorCardProps {
  projectName: string;
  editingReportId: string | null;
  editorTitle: string;
  editorFromDate: string;
  editorToDate: string;
  editorBranch: string;
  editorMarkdown: string;
  editorZalo: string;
  editorPayload: WeeklyReportPayloadDTO | null;
  editorFormatTab: WeeklyFormatTab;
  savingAction: WeeklySavingAction;
  copiedMdId: string | null;
  onClose: () => void;
  onTitleChange: (value: string) => void;
  onMarkdownChange: (value: string) => void;
  onZaloChange: (value: string) => void;
  onFormatTabChange: (tab: WeeklyFormatTab) => void;
  onCopyMarkdown: (content: string, keyId: string) => void;
  onSave: (targetStatus: "DRAFT" | "PUBLISHED") => void;
}

export function WeeklyReportEditorCard({
  projectName,
  editingReportId,
  editorTitle,
  editorFromDate,
  editorToDate,
  editorBranch,
  editorMarkdown,
  editorZalo,
  editorPayload,
  editorFormatTab,
  savingAction,
  copiedMdId,
  onClose,
  onTitleChange,
  onMarkdownChange,
  onZaloChange,
  onFormatTabChange,
  onCopyMarkdown,
  onSave,
}: WeeklyReportEditorCardProps) {
  return (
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
              {formatHcmDateVi(editorFromDate)} – {formatHcmDateVi(editorToDate)} · nhánh{" "}
              {editorBranch}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Bạn có thể sửa tay trực tiếp nội dung Markdown hoặc Zalo bên dưới trước khi Lưu nháp
            hoặc Công khai lên trang Report.
          </p>
        </div>

        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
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
              Đã lọc gọn {editorPayload.github.excludedPromotionCount} PR merge nhánh nội bộ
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
          onChange={(e) => onTitleChange(e.target.value)}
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
              onClick={() => onFormatTabChange("markdown")}
            >
              📄 Soạn thảo Markdown (Gửi Giảng viên)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={editorFormatTab === "zalo" ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => onFormatTabChange("zalo")}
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
              onClick={() => onCopyMarkdown(editorMarkdown, "editor")}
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
            onChange={(e) => onMarkdownChange(e.target.value)}
            rows={16}
            className="font-mono text-xs leading-relaxed"
            aria-label="Nội dung báo cáo Markdown"
          />
        ) : (
          <Textarea
            value={editorZalo}
            onChange={(e) => onZaloChange(e.target.value)}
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
          onClick={() => onSave("DRAFT")}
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
          onClick={() => onSave("PUBLISHED")}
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
  );
}

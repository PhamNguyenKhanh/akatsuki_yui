"use client";

import * as React from "react";
import { AlertCircle, FileText, Lock, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useWeeklyReportState } from "@/components/reports/use-weekly-report-state";
import { WeeklyReportEditorCard } from "@/components/reports/weekly-report-editor-card";
import { WeeklyReportGeneratorBar } from "@/components/reports/weekly-report-generator-bar";
import { WeeklyReportHistoryList } from "@/components/reports/weekly-report-history-list";
import type { ActiveSprintDateRangeOption } from "@/components/reports/weekly-report-utils";
import { WeeklyReportViewerCard } from "@/components/reports/weekly-report-viewer-card";
import type { SavedWeeklyReportDTO } from "@/modules/reports/weekly-report.service";

export type { ActiveSprintDateRangeOption };

interface WeeklyReportTabProps {
  projectId: string;
  projectName: string;
  isAdmin: boolean;
  isReadOnly: boolean;
  initialReports: SavedWeeklyReportDTO[];
  activeSprintRange?: ActiveSprintDateRangeOption | null;
}

export function WeeklyReportTab({
  projectId,
  projectName,
  isAdmin,
  isReadOnly,
  initialReports,
  activeSprintRange = null,
}: WeeklyReportTabProps) {
  const state = useWeeklyReportState({
    projectId,
    isAdmin,
    isReadOnly,
    initialReports,
    activeSprintRange,
  });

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
                <WeeklyReportGeneratorBar
                  fromYmd={state.fromYmd}
                  toYmd={state.toYmd}
                  baseBranch={state.baseBranch}
                  excludePromotionMerges={state.excludePromotionMerges}
                  generating={state.generating}
                  generateError={state.generateError}
                  activeSprintRange={activeSprintRange}
                  onFromYmdChange={state.setFromYmd}
                  onToYmdChange={state.setToYmd}
                  onBaseBranchChange={state.setBaseBranch}
                  onExcludePromotionMergesChange={state.setExcludePromotionMerges}
                  onApplyQuickDatePreset={state.applyQuickDatePreset}
                  onGenerate={() => void state.handleGenerateFromGitHub()}
                />

                {/* ADMIN PREVIEW & DUAL-FORMAT EDITOR */}
                {state.editorOpen && (
                  <WeeklyReportEditorCard
                    projectName={projectName}
                    editingReportId={state.editingReportId}
                    editorTitle={state.editorTitle}
                    editorFromDate={state.editorFromDate}
                    editorToDate={state.editorToDate}
                    editorBranch={state.editorBranch}
                    editorMarkdown={state.editorMarkdown}
                    editorZalo={state.editorZalo}
                    editorPayload={state.editorPayload}
                    editorFormatTab={state.editorFormatTab}
                    savingAction={state.savingAction}
                    copiedMdId={state.copiedMdId}
                    onClose={state.handleCloseEditor}
                    onTitleChange={state.setEditorTitle}
                    onMarkdownChange={state.setEditorMarkdown}
                    onZaloChange={state.setEditorZalo}
                    onFormatTabChange={state.setEditorFormatTab}
                    onCopyMarkdown={(content, keyId) =>
                      void state.handleCopyMarkdown(content, keyId)
                    }
                    onSave={(targetStatus) => void state.handleSaveReport(targetStatus)}
                  />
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
                    ? `Danh sách Báo cáo Tuần của Project (${state.reports.length})`
                    : `Báo cáo Tiến độ Tuần đã Công khai (${state.reports.length})`}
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
          {state.reports.length === 0 ? (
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
              <WeeklyReportHistoryList
                reports={state.reports}
                selectedReportId={state.selectedReport?.id}
                isAdmin={isAdmin}
                onSelectReport={state.setSelectedReportId}
              />

              {state.selectedReport && (
                <WeeklyReportViewerCard
                  projectName={projectName}
                  selectedReport={state.selectedReport}
                  isAdmin={isAdmin}
                  isReadOnly={isReadOnly}
                  viewerTab={state.viewerTab}
                  copiedMdId={state.copiedMdId}
                  busyReportActionId={state.busyReportActionId}
                  onViewerTabChange={state.setViewerTab}
                  onCopyMarkdown={(content, keyId) => void state.handleCopyMarkdown(content, keyId)}
                  onEdit={state.handleLoadReportIntoEditor}
                  onTogglePublishStatus={(report) => void state.handleTogglePublishStatus(report)}
                  onDelete={(reportId) => void state.handleDeleteReport(reportId)}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

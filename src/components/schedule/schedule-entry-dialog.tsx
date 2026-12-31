"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatHcmDateVi } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import { SCOPE_OPTIONS, type ModalState } from "./schedule-client-helpers";

interface ScheduleEntryDialogProps {
  modal: ModalState | null;
  todayYmd: string;
  projectEndDate: string;
  submitting: boolean;
  isEditingReadOnly: boolean;
  canDeleteModal: boolean;
  previewRepeatEndYmd: string | null;
  isPreviewExceedingProject: boolean;
  onClose: () => void;
  onChange: (next: ModalState) => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
  onDelete: () => Promise<void>;
}

export function ScheduleEntryDialog({
  modal,
  todayYmd,
  projectEndDate,
  submitting,
  isEditingReadOnly,
  canDeleteModal,
  previewRepeatEndYmd,
  isPreviewExceedingProject,
  onClose,
  onChange,
  onSave,
  onDelete,
}: ScheduleEntryDialogProps) {
  return (
    <Dialog open={modal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {modal && (
          <form onSubmit={onSave} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {modal.mode === "create"
                  ? "Thêm khung giờ bận"
                  : isEditingReadOnly
                    ? `Lịch bận của ${modal.occurrence?.userFullName}`
                    : "Chi tiết khung giờ bận"}
              </DialogTitle>
              <DialogDescription>
                {modal.mode === "create"
                  ? `Ghi chú khoảng thời gian bạn bận (từ hiện tại đến hạn Project ${formatHcmDateVi(projectEndDate)}).`
                  : isEditingReadOnly
                    ? "Bạn đang xem ghi chú lịch bận của thành viên khác."
                    : "Cập nhật khoảng thời gian, số tuần lặp lại hoặc xóa ghi chú này."}
              </DialogDescription>
            </DialogHeader>

            {modal.errorMessage && (
              <Alert variant="destructive">
                <AlertTitle>Không thể lưu lịch bận</AlertTitle>
                <AlertDescription>{modal.errorMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="schedule-date">Ngày</Label>
                <Input
                  id="schedule-date"
                  type="date"
                  min={modal.mode === "create" ? todayYmd : undefined}
                  max={projectEndDate}
                  value={modal.date}
                  onChange={(e) => onChange({ ...modal, date: e.target.value })}
                  disabled={
                    isEditingReadOnly ||
                    (modal.mode === "edit" &&
                      Boolean(modal.occurrence?.isRecurring) &&
                      modal.scope === "THIS_WEEK")
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="schedule-start-time">Từ giờ</Label>
                  <Input
                    id="schedule-start-time"
                    type="time"
                    value={modal.startTime}
                    onChange={(e) => onChange({ ...modal, startTime: e.target.value })}
                    disabled={isEditingReadOnly}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="schedule-end-time">Đến giờ</Label>
                    {!isEditingReadOnly && (
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={modal.endAtMidnight}
                          onChange={(e) =>
                            onChange({
                              ...modal,
                              endAtMidnight: e.target.checked,
                            })
                          }
                          className="h-3.5 w-3.5 rounded border-input"
                        />
                        <span>24:00 (Hết ngày)</span>
                      </label>
                    )}
                  </div>
                  <Input
                    id="schedule-end-time"
                    type="time"
                    value={modal.endAtMidnight ? "23:59" : modal.endTime}
                    onChange={(e) => onChange({ ...modal, endTime: e.target.value })}
                    disabled={isEditingReadOnly || modal.endAtMidnight}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-md border border-border p-3">
                <label
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    isEditingReadOnly ? "opacity-70" : "cursor-pointer"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={modal.isRecurring}
                    disabled={
                      isEditingReadOnly ||
                      (modal.mode === "edit" &&
                        Boolean(modal.occurrence?.isRecurring) &&
                        modal.scope === "THIS_WEEK")
                    }
                    onChange={(e) => onChange({ ...modal, isRecurring: e.target.checked })}
                    className="h-4 w-4 rounded border-input"
                  />
                  <div>
                    <p className="font-medium text-foreground">Lặp lại hàng tuần</p>
                    <p className="text-xs text-muted-foreground">
                      Tự động lặp lại vào đúng thứ này theo số tuần bạn chọn hoặc đến hết Project.
                    </p>
                  </div>
                </label>

                {modal.isRecurring &&
                  !(
                    modal.mode === "edit" &&
                    modal.occurrence?.isRecurring &&
                    modal.scope === "THIS_WEEK"
                  ) && (
                    <div className="mt-2 space-y-2 border-t border-border pt-2.5 text-xs">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="schedule-repeat-mode"
                          value="SPECIFIC_WEEKS"
                          checked={modal.repeatMode === "SPECIFIC_WEEKS"}
                          disabled={isEditingReadOnly}
                          onChange={() => onChange({ ...modal, repeatMode: "SPECIFIC_WEEKS" })}
                        />
                        <span className="font-medium text-foreground">
                          Áp dụng trong số tuần cụ thể (tính từ tuần này):
                        </span>
                      </label>

                      {modal.repeatMode === "SPECIFIC_WEEKS" && (
                        <div className="ml-6 space-y-1">
                          <div className="flex items-center gap-2">
                            <Input
                              id="schedule-repeat-weeks"
                              type="number"
                              min={1}
                              max={260}
                              value={modal.repeatWeeks}
                              disabled={isEditingReadOnly}
                              onChange={(e) => onChange({ ...modal, repeatWeeks: e.target.value })}
                              className="h-8 w-24 text-xs"
                            />
                            <span className="text-muted-foreground">tuần (VD: 3, 8, 10 tuần)</span>
                          </div>
                          {previewRepeatEndYmd && (
                            <p
                              className={cn(
                                "text-[11px]",
                                isPreviewExceedingProject
                                  ? "font-medium text-destructive"
                                  : "text-muted-foreground"
                              )}
                            >
                              {isPreviewExceedingProject
                                ? `Vượt quá hạn chót Project (${formatHcmDateVi(projectEndDate)}) — lịch sẽ đến ngày ${formatHcmDateVi(previewRepeatEndYmd)}.`
                                : `Áp dụng đến ngày ${formatHcmDateVi(previewRepeatEndYmd)}.`}
                            </p>
                          )}
                        </div>
                      )}

                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="schedule-repeat-mode"
                          value="UNTIL_PROJECT_END"
                          checked={modal.repeatMode === "UNTIL_PROJECT_END"}
                          disabled={isEditingReadOnly}
                          onChange={() => onChange({ ...modal, repeatMode: "UNTIL_PROJECT_END" })}
                        />
                        <span className="font-medium text-foreground">
                          Lặp lại đến hết thời hạn Project ({formatHcmDateVi(projectEndDate)})
                        </span>
                      </label>
                    </div>
                  )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="schedule-note">Ghi chú lý do bận (Tùy chọn)</Label>
                <Textarea
                  id="schedule-note"
                  value={modal.note}
                  onChange={(e) => onChange({ ...modal, note: e.target.value })}
                  placeholder="VD: Học trên trường, Đi làm thêm, Việc cá nhân..."
                  maxLength={500}
                  rows={3}
                  disabled={isEditingReadOnly}
                />
              </div>

              {modal.mode === "edit" &&
                modal.occurrence?.isRecurring &&
                (modal.occurrence.canEdit || modal.occurrence.canDelete) && (
                  <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
                    <p className="text-xs font-semibold text-foreground">
                      Phạm vi áp dụng cho lịch lặp lại:
                    </p>
                    <div className="space-y-1.5">
                      {SCOPE_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className="flex cursor-pointer items-start gap-2 text-xs"
                        >
                          <input
                            type="radio"
                            name="schedule-recurrence-scope"
                            value={opt.value}
                            checked={modal.scope === opt.value}
                            onChange={() => onChange({ ...modal, scope: opt.value })}
                            className="mt-0.5"
                          />
                          <div>
                            <span className="font-medium text-foreground">{opt.label}</span>
                            <p className="text-[11px] text-muted-foreground">{opt.description}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              <div>
                {canDeleteModal && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={submitting}
                    onClick={() => void onDelete()}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Xóa lịch này</span>
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                  {isEditingReadOnly ? "Đóng" : "Hủy"}
                </Button>
                {!isEditingReadOnly && (
                  <Button type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{modal.mode === "create" ? "Lưu lịch bận" : "Lưu thay đổi"}</span>
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MeetLinkDTO, ProjectMeetingsBundleDTO } from "@/modules/meetings/meeting.types";
import { CUSTOM_MEET_LINK_VALUE, type MeetingFormState } from "./meeting-client-helpers";

interface MeetingFormDialogProps {
  meetingModal: MeetingFormState | null;
  todayYmd: string;
  meetLinks: MeetLinkDTO[];
  eligibleMembers: ProjectMeetingsBundleDTO["members"];
  submitting: boolean;
  onClose: () => void;
  onChange: (next: MeetingFormState) => void;
  onApplyDurationPreset: (minutes: number) => void;
  onToggleParticipant: (userId: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function MeetingFormDialog({
  meetingModal,
  todayYmd,
  meetLinks,
  eligibleMembers,
  submitting,
  onClose,
  onChange,
  onApplyDurationPreset,
  onToggleParticipant,
  onSubmit,
}: MeetingFormDialogProps) {
  return (
    <Dialog open={meetingModal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {meetingModal && (
          <form onSubmit={onSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {meetingModal.mode === "create" ? "Tạo cuộc họp Google Meet" : "Chỉnh sửa cuộc họp"}
              </DialogTitle>
              <DialogDescription>
                Hệ thống sẽ kiểm tra thời gian không ở quá khứ và không trùng lịch bận trong
                Schedule của các thành viên tham gia.
              </DialogDescription>
            </DialogHeader>

            {meetingModal.errorMessage && (
              <Alert variant="destructive">
                <AlertTitle>Không thể lưu cuộc họp</AlertTitle>
                <AlertDescription>{meetingModal.errorMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-title">Tiêu đề cuộc họp *</Label>
                <Input
                  id="meeting-title"
                  value={meetingModal.title}
                  onChange={(e) => onChange({ ...meetingModal, title: e.target.value })}
                  placeholder="VD: Sprint Planning / Họp tiến độ tuần"
                  maxLength={200}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="meeting-date">Ngày họp *</Label>
                <Input
                  id="meeting-date"
                  type="date"
                  min={todayYmd}
                  value={meetingModal.date}
                  onChange={(e) => onChange({ ...meetingModal, date: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-start">Từ giờ *</Label>
                  <Input
                    id="meeting-start"
                    type="time"
                    value={meetingModal.startTime}
                    onChange={(e) => onChange({ ...meetingModal, startTime: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="meeting-end">Đến giờ *</Label>
                    <label className="flex cursor-pointer items-center gap-1 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={meetingModal.endAtMidnight}
                        onChange={(e) =>
                          onChange({ ...meetingModal, endAtMidnight: e.target.checked })
                        }
                      />
                      <span>24:00</span>
                    </label>
                  </div>
                  <Input
                    id="meeting-end"
                    type="time"
                    value={meetingModal.endAtMidnight ? "23:59" : meetingModal.endTime}
                    disabled={meetingModal.endAtMidnight}
                    onChange={(e) => onChange({ ...meetingModal, endTime: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Thời lượng nhanh:</span>
                {[30, 60, 90].map((mins) => (
                  <Button
                    key={mins}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => onApplyDurationPreset(mins)}
                  >
                    +{mins} phút
                  </Button>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="meeting-link-select">Link Google Meet *</Label>
                <Select
                  value={meetingModal.selectedLinkId}
                  onValueChange={(value) => onChange({ ...meetingModal, selectedLinkId: value })}
                >
                  <SelectTrigger id="meeting-link-select">
                    <SelectValue placeholder="Chọn link Google Meet" />
                  </SelectTrigger>
                  <SelectContent>
                    {meetLinks.map((link) => (
                      <SelectItem key={link.id} value={link.id}>
                        {link.label} ({link.url})
                      </SelectItem>
                    ))}
                    <SelectItem value={CUSTOM_MEET_LINK_VALUE}>
                      Nhập link Google Meet mới...
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {meetingModal.selectedLinkId === CUSTOM_MEET_LINK_VALUE && (
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-custom-url">URL Google Meet *</Label>
                  <Input
                    id="meeting-custom-url"
                    type="url"
                    value={meetingModal.customUrl}
                    onChange={(e) => onChange({ ...meetingModal, customUrl: e.target.value })}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    required
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Thành viên tham gia (kiểm tra lịch bận) *</Label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...meetingModal,
                          participantUserIds: eligibleMembers.map((m) => m.userId),
                        })
                      }
                      className="cursor-pointer text-xs text-primary hover:underline"
                    >
                      Chọn tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ ...meetingModal, participantUserIds: [] })}
                      className="cursor-pointer text-xs text-muted-foreground hover:underline"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>
                <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-md border border-border p-2.5 sm:grid-cols-2">
                  {eligibleMembers.map((member) => {
                    const checked = meetingModal.participantUserIds.includes(member.userId);
                    return (
                      <label
                        key={member.userId}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-accent"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleParticipant(member.userId)}
                        />
                        <span className="truncate">{member.fullName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="meeting-description">Nội dung / Ghi chú (Tùy chọn)</Label>
                <Textarea
                  id="meeting-description"
                  value={meetingModal.description}
                  onChange={(e) => onChange({ ...meetingModal, description: e.target.value })}
                  placeholder="Agenda cuộc họp, tài liệu cần chuẩn bị..."
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Hủy
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{meetingModal.mode === "create" ? "Tạo cuộc họp" : "Lưu thay đổi"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

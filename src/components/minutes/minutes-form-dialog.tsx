"use client";

import * as React from "react";
import { Plus, Trash2, Wand2 } from "lucide-react";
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
import { formatDateDdMmYyyy } from "@/modules/minutes/minutes.matcher";
import type { MeetingMinutesDTO, MinutesMeetingOptionDTO } from "@/modules/minutes/minutes.types";
import type { MinutesFormState } from "./minutes-client-helpers";

interface MinutesFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingMinutes: MeetingMinutesDTO | null;
  form: MinutesFormState;
  setForm: React.Dispatch<React.SetStateAction<MinutesFormState>>;
  meetings: MinutesMeetingOptionDTO[];
  savingMinutes: boolean;
  onSelectSourceMeeting: (nextMeetingId: string) => void;
  onApplyAutoNames: () => void;
  onTimeChange: (field: "startTime" | "endTime", value: string) => void;
  onAddStudentRow: () => void;
  onRemoveStudentRow: (index: number) => void;
  onUpdateStudentRow: (index: number, field: "fullName" | "studentCode", value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function MinutesFormDialog({
  open,
  onOpenChange,
  editingMinutes,
  form,
  setForm,
  meetings,
  savingMinutes,
  onSelectSourceMeeting,
  onApplyAutoNames,
  onTimeChange,
  onAddStudentRow,
  onRemoveStudentRow,
  onUpdateStudentRow,
  onSubmit,
}: MinutesFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingMinutes ? "Chỉnh sửa Biên bản họp" : "Tạo Biên bản họp mới"}
          </DialogTitle>
          <DialogDescription>
            Chọn cuộc họp để tự động điền thời gian, địa điểm và đối chiếu MSSV thành viên tham gia.
            Thư ký có thể chỉnh sửa lại toàn bộ nội dung trước khi lưu hoặc xuất file .docx.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Cuộc họp nguồn (tự động điền thông tin)</Label>
              <Select value={form.meetingId || "__none__"} onValueChange={onSelectSourceMeeting}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn cuộc họp để điền tự động..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">-- Không liên kết cuộc họp (nhập tay) --</SelectItem>
                  {meetings.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.title} ({formatDateDdMmYyyy(m.date)} · {m.startTime}–{m.endTime})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="minutes-title">Tiêu đề biên bản *</Label>
                {form.meetingId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs"
                    onClick={onApplyAutoNames}
                  >
                    <Wand2 className="mr-1 h-3 w-3" />
                    Đặt tự động theo cuộc họp
                  </Button>
                )}
              </div>
              <Input
                id="minutes-title"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    autoNameFromMeeting: false,
                    title: e.target.value,
                  }))
                }
                placeholder="MEETING MINUTES – GRADUATION PROJECT GUIDANCE – SESSION 1"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="minutes-filename">Tên file xuất (.docx) *</Label>
              <Input
                id="minutes-filename"
                value={form.fileName}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    autoNameFromMeeting: false,
                    fileName: e.target.value,
                  }))
                }
                placeholder="Session 1 (11-05-2026)"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="minutes-date">Ngày họp *</Label>
              <Input
                id="minutes-date"
                type="date"
                value={form.meetingDate}
                onChange={(e) => setForm((prev) => ({ ...prev, meetingDate: e.target.value }))}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="minutes-start">Bắt đầu *</Label>
                <Input
                  id="minutes-start"
                  type="time"
                  value={form.startTime}
                  onChange={(e) => onTimeChange("startTime", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="minutes-end">Kết thúc *</Label>
                <Input
                  id="minutes-end"
                  type="time"
                  value={form.endTime}
                  onChange={(e) => onTimeChange("endTime", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="minutes-duration">Thời lượng (hiển thị trong biên bản) *</Label>
              <Input
                id="minutes-duration"
                value={form.durationText}
                onChange={(e) => setForm((prev) => ({ ...prev, durationText: e.target.value }))}
                placeholder="1 hours 25 minutes"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="minutes-location">Địa điểm *</Label>
              <Input
                id="minutes-location"
                value={form.location}
                onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                placeholder="Meeting Online"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="minutes-lecturer">Supervising Lecturer</Label>
              <Input
                id="minutes-lecturer"
                value={form.supervisingLecturer}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, supervisingLecturer: e.target.value }))
                }
                placeholder="Nguyen Thien Nhon"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="minutes-class">Class</Label>
              <Input
                id="minutes-class"
                value={form.classCode}
                onChange={(e) => setForm((prev) => ({ ...prev, classCode: e.target.value }))}
                placeholder="SEP490_09"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="minutes-proposed-title">Proposed Graduation Project Title</Label>
              <Input
                id="minutes-proposed-title"
                value={form.proposedTitle}
                onChange={(e) => setForm((prev) => ({ ...prev, proposedTitle: e.target.value }))}
                placeholder="Borrowed Shapes"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <Label>Danh sách Sinh viên tham gia ({form.students.length})</Label>
              <Button type="button" size="sm" variant="outline" onClick={onAddStudentRow}>
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm dòng</span>
              </Button>
            </div>
            {form.students.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Chưa có sinh viên nào. Hãy bấm &ldquo;Thêm dòng&rdquo; hoặc chọn cuộc họp có thành
                viên tham gia.
              </p>
            ) : (
              <div className="space-y-2">
                {form.students.map((student, index) => (
                  <div key={index} className="grid grid-cols-12 items-center gap-2">
                    <Input
                      className="col-span-7"
                      placeholder="Họ tên đầy đủ (vd: Nguyen Tan Minh)"
                      value={student.fullName}
                      onChange={(e) => onUpdateStudentRow(index, "fullName", e.target.value)}
                    />
                    <Input
                      className="col-span-4"
                      placeholder="MSSV (vd: CE180111)"
                      value={student.studentCode}
                      onChange={(e) => onUpdateStudentRow(index, "studentCode", e.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="col-span-1 px-0"
                      onClick={() => onRemoveStudentRow(index)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="minutes-guidance">
              Guidance Content (The supervising lecturer discussed) *
            </Label>
            <Textarea
              id="minutes-guidance"
              rows={5}
              value={form.guidanceContent}
              onChange={(e) => setForm((prev) => ({ ...prev, guidanceContent: e.target.value }))}
              placeholder="Nhập nội dung GVHD trao đổi, quy định nhóm, yêu cầu công việc..."
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="minutes-conclusion">Conclusion of the supervising lecturer</Label>
            <Textarea
              id="minutes-conclusion"
              rows={3}
              value={form.conclusion}
              onChange={(e) => setForm((prev) => ({ ...prev, conclusion: e.target.value }))}
              placeholder="Nhập kết luận của giảng viên hướng dẫn..."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="minutes-lecturer-signer">Người ký (Supervising Lecturer)</Label>
              <Input
                id="minutes-lecturer-signer"
                value={form.lecturerSigner}
                onChange={(e) => setForm((prev) => ({ ...prev, lecturerSigner: e.target.value }))}
                placeholder="Nguyen Thien Nhon"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="minutes-student-signer">Người ký (Student đại diện)</Label>
              <Input
                id="minutes-student-signer"
                value={form.studentSigner}
                onChange={(e) => setForm((prev) => ({ ...prev, studentSigner: e.target.value }))}
                placeholder="Vo Truong Nhat Dang"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={savingMinutes}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={savingMinutes}>
              {savingMinutes ? "Đang lưu..." : editingMinutes ? "Lưu thay đổi" : "Lưu biên bản"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

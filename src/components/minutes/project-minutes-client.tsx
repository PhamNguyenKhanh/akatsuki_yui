"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Download,
  FileText,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  createMeetingMinutesAction,
  deleteMeetingMinutesAction,
  updateMeetingMinutesAction,
  upsertProjectMinutesConfigAction,
} from "@/modules/minutes/minutes.actions";
import {
  buildDefaultMinutesFileName,
  buildDefaultMinutesTitle,
  formatDateDdMmYyyy,
  formatDurationForMinutes,
  resolveParticipantsWithRoster,
  sanitizeMinutesFileName,
} from "@/modules/minutes/minutes.matcher";
import type {
  MeetingMinutesDTO,
  MinutesMeetingOptionDTO,
  MinutesStudentEntry,
  ProjectMinutesBundleDTO,
} from "@/modules/minutes/minutes.types";

interface MinutesFormState {
  meetingId: string;
  autoNameFromMeeting: boolean;
  title: string;
  fileName: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  durationText: string;
  location: string;
  supervisingLecturer: string;
  students: MinutesStudentEntry[];
  classCode: string;
  proposedTitle: string;
  guidanceContent: string;
  conclusion: string;
  lecturerSigner: string;
  studentSigner: string;
}

function parseHhmmToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 24 || m < 0 || m > 59 || (h === 24 && m > 0)) return null;
  return h * 60 + m;
}

function buildInitialFormFromMeeting(
  meeting: MinutesMeetingOptionDTO | null,
  bundle: ProjectMinutesBundleDTO
): MinutesFormState {
  const lecturer = bundle.config.supervisingLecturer || bundle.instructorName || "";
  const baseDate = meeting?.date ?? new Date().toISOString().slice(0, 10);
  const startTime = meeting?.startTime ?? "18:00";
  const endTime = meeting?.endTime ?? "19:00";
  const durationText = meeting
    ? formatDurationForMinutes(meeting.startMinute, meeting.endMinute)
    : "1 hours 0 minutes";

  const students = meeting
    ? resolveParticipantsWithRoster(meeting.participants, bundle.config.studentRoster, [lecturer])
    : bundle.config.studentRoster.map((s) => ({ ...s }));

  const title = meeting
    ? buildDefaultMinutesTitle(meeting.title)
    : "MEETING MINUTES – GRADUATION PROJECT GUIDANCE";
  const fileName = meeting
    ? buildDefaultMinutesFileName(meeting.title, baseDate)
    : buildDefaultMinutesFileName("Meeting-Minutes", baseDate);

  return {
    meetingId: meeting?.id ?? "",
    autoNameFromMeeting: Boolean(meeting),
    title,
    fileName,
    meetingDate: baseDate,
    startTime,
    endTime,
    durationText,
    location: meeting?.locationLabel || bundle.config.defaultLocation || "Meeting Online",
    supervisingLecturer: lecturer,
    students,
    classCode: bundle.config.classCode || "",
    proposedTitle: bundle.config.proposedTitle || bundle.projectName,
    guidanceContent: "",
    conclusion: "",
    lecturerSigner: lecturer,
    studentSigner: students[0]?.fullName ?? "",
  };
}

function buildFormFromMinutes(minutes: MeetingMinutesDTO): MinutesFormState {
  return {
    meetingId: minutes.meetingId ?? "",
    autoNameFromMeeting: false,
    title: minutes.title,
    fileName: minutes.fileName,
    meetingDate: minutes.meetingDate,
    startTime: minutes.startTime,
    endTime: minutes.endTime,
    durationText: minutes.durationText,
    location: minutes.location,
    supervisingLecturer: minutes.supervisingLecturer,
    students: minutes.students.map((s) => ({ ...s })),
    classCode: minutes.classCode,
    proposedTitle: minutes.proposedTitle,
    guidanceContent: minutes.guidanceContent,
    conclusion: minutes.conclusion,
    lecturerSigner: minutes.lecturerSigner,
    studentSigner: minutes.studentSigner,
  };
}

export function ProjectMinutesClient({
  bundle,
  initialMeetingId,
}: {
  bundle: ProjectMinutesBundleDTO;
  initialMeetingId?: string;
}) {
  const router = useRouter();
  const { projectId, config, minutesList, meetings, members, capabilities } = bundle;

  const initialMatchedMeeting = React.useMemo(
    () =>
      initialMeetingId && capabilities.canEditMinutes
        ? (meetings.find((m) => m.id === initialMeetingId) ?? null)
        : null,
    [initialMeetingId, capabilities.canEditMinutes, meetings]
  );

  const [minutesDialogOpen, setMinutesDialogOpen] = React.useState(() =>
    Boolean(initialMatchedMeeting)
  );
  const [editingMinutes, setEditingMinutes] = React.useState<MeetingMinutesDTO | null>(null);
  const [form, setForm] = React.useState<MinutesFormState>(() =>
    buildInitialFormFromMeeting(initialMatchedMeeting, bundle)
  );
  const [savingMinutes, setSavingMinutes] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Config dialog state
  const [configDialogOpen, setConfigDialogOpen] = React.useState(false);
  const [configClassCode, setConfigClassCode] = React.useState(config.classCode);
  const [configProposedTitle, setConfigProposedTitle] = React.useState(config.proposedTitle);
  const [configLecturer, setConfigLecturer] = React.useState(config.supervisingLecturer);
  const [configLocation, setConfigLocation] = React.useState(config.defaultLocation);
  const [configRoster, setConfigRoster] = React.useState<MinutesStudentEntry[]>(config.studentRoster);
  const [savingConfig, setSavingConfig] = React.useState(false);

  function openCreateDialog(meeting: MinutesMeetingOptionDTO | null = null) {
    setEditingMinutes(null);
    setForm(buildInitialFormFromMeeting(meeting, bundle));
    setMinutesDialogOpen(true);
  }

  function openEditDialog(minutes: MeetingMinutesDTO) {
    setEditingMinutes(minutes);
    setForm(buildFormFromMinutes(minutes));
    setMinutesDialogOpen(true);
  }

  function handleSelectSourceMeeting(nextMeetingId: string) {
    if (nextMeetingId === "__none__") {
      setForm((prev) => ({
        ...prev,
        meetingId: "",
        autoNameFromMeeting: false,
      }));
      return;
    }

    const meeting = meetings.find((m) => m.id === nextMeetingId);
    if (!meeting) return;

    const students = resolveParticipantsWithRoster(
      meeting.participants,
      bundle.config.studentRoster,
      [form.supervisingLecturer || bundle.config.supervisingLecturer]
    );
    const durationText = formatDurationForMinutes(meeting.startMinute, meeting.endMinute);

    setForm((prev) => ({
      ...prev,
      meetingId: meeting.id,
      title: prev.autoNameFromMeeting ? buildDefaultMinutesTitle(meeting.title) : prev.title,
      fileName: prev.autoNameFromMeeting
        ? buildDefaultMinutesFileName(meeting.title, meeting.date)
        : prev.fileName,
      meetingDate: meeting.date,
      startTime: meeting.startTime,
      endTime: meeting.endTime,
      durationText,
      location: meeting.locationLabel || prev.location || "Meeting Online",
      students: students.length > 0 ? students : prev.students,
      studentSigner: prev.studentSigner || students[0]?.fullName || "",
    }));
  }

  function applyAutoNamesFromCurrentMeeting() {
    const meeting = meetings.find((m) => m.id === form.meetingId);
    const sourceTitle = meeting?.title ?? form.title;
    setForm((prev) => ({
      ...prev,
      autoNameFromMeeting: true,
      title: buildDefaultMinutesTitle(sourceTitle),
      fileName: buildDefaultMinutesFileName(sourceTitle, prev.meetingDate),
    }));
  }

  function handleTimeChange(field: "startTime" | "endTime", value: string) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const s = parseHhmmToMinutes(next.startTime);
      const e = parseHhmmToMinutes(next.endTime);
      if (s !== null && e !== null && e >= s) {
        next.durationText = formatDurationForMinutes(s, e);
      }
      return next;
    });
  }

  function handleAddStudentRow() {
    setForm((prev) => ({
      ...prev,
      students: [...prev.students, { userId: null, fullName: "", studentCode: "" }],
    }));
  }

  function handleRemoveStudentRow(index: number) {
    setForm((prev) => ({
      ...prev,
      students: prev.students.filter((_, idx) => idx !== index),
    }));
  }

  function handleUpdateStudentRow(
    index: number,
    field: "fullName" | "studentCode",
    value: string
  ) {
    setForm((prev) => ({
      ...prev,
      students: prev.students.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)),
    }));
  }

  async function handleSaveMinutes(event: React.FormEvent) {
    event.preventDefault();
    setSavingMinutes(true);
    try {
      const cleanedStudents = form.students
        .map((s) => ({
          userId: s.userId ?? null,
          fullName: s.fullName.trim(),
          studentCode: s.studentCode.trim(),
        }))
        .filter((s) => s.fullName.length > 0);

      const payload = {
        meetingId: form.meetingId || null,
        title: form.title.trim(),
        fileName: sanitizeMinutesFileName(form.fileName),
        meetingDate: form.meetingDate,
        startTime: form.startTime,
        endTime: form.endTime,
        durationText: form.durationText.trim(),
        location: form.location.trim(),
        supervisingLecturer: form.supervisingLecturer.trim(),
        students: cleanedStudents,
        classCode: form.classCode.trim(),
        proposedTitle: form.proposedTitle.trim(),
        guidanceContent: form.guidanceContent.trim(),
        conclusion: form.conclusion.trim(),
        lecturerSigner: form.lecturerSigner.trim(),
        studentSigner: form.studentSigner.trim(),
      };

      const result = editingMinutes
        ? await updateMeetingMinutesAction(projectId, editingMinutes.id, payload)
        : await createMeetingMinutesAction(projectId, payload);

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(
        editingMinutes ? "Đã cập nhật biên bản họp." : "Đã tạo và lưu biên bản họp mới."
      );
      setMinutesDialogOpen(false);
      router.refresh();
    } finally {
      setSavingMinutes(false);
    }
  }

  async function handleDeleteMinutes(minutes: MeetingMinutesDTO) {
    setDeletingId(minutes.id);
    try {
      const result = await deleteMeetingMinutesAction(projectId, minutes.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Đã xóa biên bản họp.");
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  function handleOpenConfigDialog() {
    setConfigClassCode(config.classCode);
    setConfigProposedTitle(config.proposedTitle);
    setConfigLecturer(config.supervisingLecturer);
    setConfigLocation(config.defaultLocation);
    setConfigRoster(config.studentRoster.map((s) => ({ ...s })));
    setConfigDialogOpen(true);
  }

  function handleImportMembersToRoster() {
    const existingUserIds = new Set(configRoster.map((r) => r.userId).filter(Boolean));
    const additions: MinutesStudentEntry[] = members
      .filter(
        (m) =>
          (m.projectRole === "LEADER" || m.projectRole === "MEMBER") &&
          !existingUserIds.has(m.userId)
      )
      .map((m) => ({
        userId: m.userId,
        fullName: m.fullName,
        studentCode: "",
      }));

    if (additions.length === 0) {
      toast.info("Tất cả thành viên nhóm đã có trong danh sách cấu hình.");
      return;
    }

    setConfigRoster((prev) => [...prev, ...additions]);
    toast.success(`Đã thêm ${additions.length} thành viên vào danh sách cấu hình.`);
  }

  async function handleSaveConfig(event: React.FormEvent) {
    event.preventDefault();
    setSavingConfig(true);
    try {
      const cleanedRoster = configRoster
        .map((r) => ({
          userId: r.userId || null,
          fullName: r.fullName.trim(),
          studentCode: r.studentCode.trim(),
        }))
        .filter((r) => r.fullName.length > 0);

      const result = await upsertProjectMinutesConfigAction(projectId, {
        classCode: configClassCode.trim(),
        proposedTitle: configProposedTitle.trim(),
        supervisingLecturer: configLecturer.trim(),
        defaultLocation: configLocation.trim() || "Meeting Online",
        studentRoster: cleanedRoster,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success("Đã lưu cấu hình biên bản họp cho Project.");
      setConfigDialogOpen(false);
      router.refresh();
    } finally {
      setSavingConfig(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileText className="h-5 w-5 text-primary" />
              <span>Danh sách Biên bản họp ({minutesList.length})</span>
            </CardTitle>
            <CardDescription>
              Lưu trữ biên bản hướng dẫn đồ án theo mẫu chuẩn, tự động điền thông tin từ cuộc họp &amp;
              cấu hình MSSV, hỗ trợ xuất file Word (.docx).
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {capabilities.canEditConfig && (
              <Button type="button" variant="outline" size="sm" onClick={handleOpenConfigDialog}>
                <Settings2 className="h-4 w-4" />
                <span>Cấu hình lớp &amp; MSSV</span>
              </Button>
            )}
            {capabilities.canEditMinutes && (
              <Button type="button" size="sm" onClick={() => openCreateDialog(null)}>
                <Plus className="h-4 w-4" />
                <span>Tạo biên bản mới</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {config.studentRoster.length === 0 && (
            <Alert>
              <AlertTitle>Chưa có cấu hình danh sách MSSV</AlertTitle>
              <AlertDescription>
                Admin hoặc Project Leader có thể bấm &ldquo;Cấu hình lớp &amp; MSSV&rdquo; để điền
                sẵn mã lớp, tên đề tài, GVHD và họ tên đầy đủ + MSSV của từng thành viên để hệ thống
                tự động đối chiếu khi tạo biên bản.
              </AlertDescription>
            </Alert>
          )}

          {minutesList.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Chưa có biên bản họp nào cho Project này. Hãy tạo biên bản mới hoặc bấm &ldquo;Tạo biên
              bản&rdquo; từ một cuộc họp.
            </div>
          ) : (
            <div className="space-y-3">
              {minutesList.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/20"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-foreground">{item.title}</h3>
                        {item.classCode && <Badge variant="secondary">{item.classCode}</Badge>}
                        {item.meetingTitle && (
                          <Badge variant="outline">Từ: {item.meetingTitle}</Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5" />
                          {item.startTime} – {item.endTime} ({item.durationText}),{" "}
                          {formatDateDdMmYyyy(item.meetingDate)}
                        </span>
                        <span>Địa điểm: {item.location}</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {item.students.length} sinh viên
                        </span>
                        <span>File: {item.fileName}.docx</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button asChild size="sm" variant="default">
                        <a
                          href={`/api/v1/projects/${projectId}/minutes/${item.id}/export`}
                          download={`${item.fileName}.docx`}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Xuất .docx</span>
                        </a>
                      </Button>
                      {capabilities.canEditMinutes && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditDialog(item)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Sửa</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={deletingId === item.id}
                            onClick={() => handleDeleteMinutes(item)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 rounded-md bg-muted/30 p-3 text-xs text-muted-foreground sm:grid-cols-2">
                    <div>
                      <span className="font-medium text-foreground">GVHD:</span>{" "}
                      {item.supervisingLecturer || "Chưa điền"}
                    </div>
                    <div>
                      <span className="font-medium text-foreground">Đề tài:</span>{" "}
                      {item.proposedTitle || "Chưa điền"}
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-medium text-foreground">Nội dung thảo luận:</span>{" "}
                      <span className="line-clamp-2 whitespace-pre-line">{item.guidanceContent}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog tạo / chỉnh sửa biên bản */}
      <Dialog open={minutesDialogOpen} onOpenChange={setMinutesDialogOpen}>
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

          <form onSubmit={handleSaveMinutes} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Cuộc họp nguồn (tự động điền thông tin)</Label>
                <Select
                  value={form.meetingId || "__none__"}
                  onValueChange={handleSelectSourceMeeting}
                >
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
                      onClick={applyAutoNamesFromCurrentMeeting}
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
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, meetingDate: e.target.value }))
                  }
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
                    onChange={(e) => handleTimeChange("startTime", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="minutes-end">Kết thúc *</Label>
                  <Input
                    id="minutes-end"
                    type="time"
                    value={form.endTime}
                    onChange={(e) => handleTimeChange("endTime", e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="minutes-duration">Thời lượng (hiển thị trong biên bản) *</Label>
                <Input
                  id="minutes-duration"
                  value={form.durationText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, durationText: e.target.value }))
                  }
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
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, proposedTitle: e.target.value }))
                  }
                  placeholder="Borrowed Shapes"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-md border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <Label>Danh sách Sinh viên tham gia ({form.students.length})</Label>
                <Button type="button" size="sm" variant="outline" onClick={handleAddStudentRow}>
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
                        onChange={(e) => handleUpdateStudentRow(index, "fullName", e.target.value)}
                      />
                      <Input
                        className="col-span-4"
                        placeholder="MSSV (vd: CE180111)"
                        value={student.studentCode}
                        onChange={(e) =>
                          handleUpdateStudentRow(index, "studentCode", e.target.value)
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="col-span-1 px-0"
                        onClick={() => handleRemoveStudentRow(index)}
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
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, guidanceContent: e.target.value }))
                }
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
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, lecturerSigner: e.target.value }))
                  }
                  placeholder="Nguyen Thien Nhon"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="minutes-student-signer">Người ký (Student đại diện)</Label>
                <Input
                  id="minutes-student-signer"
                  value={form.studentSigner}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, studentSigner: e.target.value }))
                  }
                  placeholder="Vo Truong Nhat Dang"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMinutesDialogOpen(false)}
                disabled={savingMinutes}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingMinutes}>
                {savingMinutes
                  ? "Đang lưu..."
                  : editingMinutes
                    ? "Lưu thay đổi"
                    : "Lưu biên bản"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog cấu hình biên bản cho Admin / Leader */}
      <Dialog open={configDialogOpen} onOpenChange={setConfigDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Cấu hình Biên bản họp Project</DialogTitle>
            <DialogDescription>
              Điền sẵn thông tin cố định của nhóm và danh sách Họ tên đầy đủ + MSSV. Khi tạo biên
              bản từ cuộc họp, hệ thống sẽ đối chiếu thông minh tên thành viên (kể cả tên viết ngắn
              hay đảo thứ tự như &ldquo;A Nguyễn&rdquo; ↔ &ldquo;Nguyễn Văn A&rdquo;).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cfg-class">Class (Mã lớp)</Label>
                <Input
                  id="cfg-class"
                  value={configClassCode}
                  onChange={(e) => setConfigClassCode(e.target.value)}
                  placeholder="SEP490_09"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-location">Địa điểm mặc định</Label>
                <Input
                  id="cfg-location"
                  value={configLocation}
                  onChange={(e) => setConfigLocation(e.target.value)}
                  placeholder="Meeting Online"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cfg-proposed-title">Proposed Graduation Project Title</Label>
                <Input
                  id="cfg-proposed-title"
                  value={configProposedTitle}
                  onChange={(e) => setConfigProposedTitle(e.target.value)}
                  placeholder="Borrowed Shapes"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="cfg-lecturer">Supervising Lecturer</Label>
                <Input
                  id="cfg-lecturer"
                  value={configLecturer}
                  onChange={(e) => setConfigLecturer(e.target.value)}
                  placeholder="Nguyen Thien Nhon"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-md border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Danh sách Sinh viên &amp; MSSV ({configRoster.length})</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleImportMembersToRoster}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Lấy từ thành viên Project</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setConfigRoster((prev) => [
                        ...prev,
                        { userId: null, fullName: "", studentCode: "" },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Thêm dòng</span>
                  </Button>
                </div>
              </div>

              {configRoster.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Chưa có sinh viên nào trong cấu hình. Bấm &ldquo;Lấy từ thành viên Project&rdquo;
                  hoặc &ldquo;Thêm dòng&rdquo;.
                </p>
              ) : (
                <div className="space-y-2">
                  {configRoster.map((entry, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <Input
                        className="col-span-5"
                        placeholder="Họ tên đầy đủ (vd: Nguyen Tan Minh)"
                        value={entry.fullName}
                        onChange={(e) =>
                          setConfigRoster((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, fullName: e.target.value } : row
                            )
                          )
                        }
                      />
                      <Input
                        className="col-span-3"
                        placeholder="MSSV (CE180111)"
                        value={entry.studentCode}
                        onChange={(e) =>
                          setConfigRoster((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, studentCode: e.target.value } : row
                            )
                          )
                        }
                      />
                      <Select
                        value={entry.userId ?? "__none__"}
                        onValueChange={(val) =>
                          setConfigRoster((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, userId: val === "__none__" ? null : val } : row
                            )
                          )
                        }
                      >
                        <SelectTrigger className="col-span-3 text-xs">
                          <SelectValue placeholder="Liên kết tài khoản" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Tự đối chiếu tên</SelectItem>
                          {members.map((m) => (
                            <SelectItem key={m.userId} value={m.userId}>
                              {m.fullName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="col-span-1 px-0"
                        onClick={() =>
                          setConfigRoster((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfigDialogOpen(false)}
                disabled={savingConfig}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingConfig}>
                {savingConfig ? "Đang lưu..." : "Lưu cấu hình"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

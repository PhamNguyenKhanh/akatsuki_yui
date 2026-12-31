"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createMeetingMinutesAction,
  deleteMeetingMinutesAction,
  updateMeetingMinutesAction,
  upsertProjectMinutesConfigAction,
} from "@/modules/minutes/minutes.actions";
import {
  buildDefaultMinutesFileName,
  buildDefaultMinutesTitle,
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
import {
  buildFormFromMinutes,
  buildInitialFormFromMeeting,
  parseHhmmToMinutes,
  type MinutesFormState,
} from "./minutes-client-helpers";
import { MinutesConfigDialog } from "./minutes-config-dialog";
import { MinutesFormDialog } from "./minutes-form-dialog";
import { MinutesListTable } from "./minutes-list-table";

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
  const [configRoster, setConfigRoster] = React.useState<MinutesStudentEntry[]>(
    config.studentRoster
  );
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

  function handleUpdateStudentRow(index: number, field: "fullName" | "studentCode", value: string) {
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
      <MinutesListTable
        projectId={projectId}
        config={config}
        minutesList={minutesList}
        capabilities={capabilities}
        deletingId={deletingId}
        onOpenConfig={handleOpenConfigDialog}
        onOpenCreate={() => openCreateDialog(null)}
        onOpenEdit={openEditDialog}
        onDelete={handleDeleteMinutes}
      />

      <MinutesFormDialog
        open={minutesDialogOpen}
        onOpenChange={setMinutesDialogOpen}
        editingMinutes={editingMinutes}
        form={form}
        setForm={setForm}
        meetings={meetings}
        savingMinutes={savingMinutes}
        onSelectSourceMeeting={handleSelectSourceMeeting}
        onApplyAutoNames={applyAutoNamesFromCurrentMeeting}
        onTimeChange={handleTimeChange}
        onAddStudentRow={handleAddStudentRow}
        onRemoveStudentRow={handleRemoveStudentRow}
        onUpdateStudentRow={handleUpdateStudentRow}
        onSubmit={handleSaveMinutes}
      />

      <MinutesConfigDialog
        open={configDialogOpen}
        onOpenChange={setConfigDialogOpen}
        configClassCode={configClassCode}
        setConfigClassCode={setConfigClassCode}
        configProposedTitle={configProposedTitle}
        setConfigProposedTitle={setConfigProposedTitle}
        configLecturer={configLecturer}
        setConfigLecturer={setConfigLecturer}
        configLocation={configLocation}
        setConfigLocation={setConfigLocation}
        configRoster={configRoster}
        setConfigRoster={setConfigRoster}
        members={members}
        savingConfig={savingConfig}
        onImportMembers={handleImportMembersToRoster}
        onSubmit={handleSaveConfig}
      />
    </div>
  );
}

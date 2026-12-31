"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProjectStatus } from "@prisma/client";
import { toast } from "sonner";
import { QuickCreateMeetingDialog } from "@/components/meetings/quick-create-meeting-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import {
  createScheduleEntryAction,
  deleteScheduleEntryAction,
  updateScheduleEntryAction,
} from "@/modules/schedule/schedule.actions";
import {
  computeRepeatUntilFromWeeks,
  minutesToHhmm,
  SCHEDULE_TIME_BLOCKS,
  type ProjectWeeklyScheduleDTO,
  type ScheduleOccurrenceDTO,
} from "@/modules/schedule/schedule.types";
import type { MeetLinkDTO } from "@/modules/meetings/meeting.types";
import {
  ALL_MEMBERS_VALUE,
  getHcmCurrentMinutes,
  type ModalState,
  type ViewMode,
} from "./schedule-client-helpers";
import { ScheduleEntryDialog } from "./schedule-entry-dialog";
import { ScheduleToolbar } from "./schedule-toolbar";
import { ScheduleWeekGrid } from "./schedule-week-grid";

export function ProjectScheduleClient({
  projectId,
  projectStatus,
  currentUserId,
  schedule,
  canManageMeetings = false,
  meetLinks = [],
}: {
  projectId: string;
  projectStatus: ProjectStatus;
  currentUserId: string;
  schedule: ProjectWeeklyScheduleDTO;
  canManageMeetings?: boolean;
  meetLinks?: MeetLinkDTO[];
}) {
  const router = useRouter();
  const [viewMode, setViewMode] = React.useState<ViewMode>("TEAM");
  const [selectedMemberId, setSelectedMemberId] = React.useState<string>(ALL_MEMBERS_VALUE);
  const hasNightEntries = React.useMemo(
    () => schedule.occurrences.some((occ) => occ.startMinute < 360),
    [schedule.occurrences]
  );
  const [showNightHours, setShowNightHours] = React.useState<boolean>(false);
  const [modal, setModal] = React.useState<ModalState | null>(null);
  const [quickMeetingSlot, setQuickMeetingSlot] = React.useState<{
    date: string;
    startTime: string;
    endTime: string;
  } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const referenceNowMs = React.useMemo(() => Date.parse(schedule.nowIso), [schedule.nowIso]);
  const effectiveShowNightHours = showNightHours || hasNightEntries;
  const isArchived = projectStatus === ProjectStatus.ARCHIVED;
  const canCreate = schedule.capabilities.canCreateOwn && !isArchived;

  const visibleBlocks = React.useMemo(
    () =>
      effectiveShowNightHours
        ? SCHEDULE_TIME_BLOCKS
        : SCHEDULE_TIME_BLOCKS.filter((block) => !block.isNight),
    [effectiveShowNightHours]
  );

  const filteredOccurrences = React.useMemo(() => {
    if (viewMode === "MINE") {
      return schedule.occurrences.filter((occ) => occ.userId === currentUserId);
    }
    if (selectedMemberId !== ALL_MEMBERS_VALUE) {
      return schedule.occurrences.filter((occ) => occ.userId === selectedMemberId);
    }
    return schedule.occurrences;
  }, [schedule.occurrences, viewMode, selectedMemberId, currentUserId]);

  const totalTrackableMembers = React.useMemo(
    () => schedule.members.filter((m) => m.projectRole !== "INSTRUCTOR").length,
    [schedule.members]
  );

  function navigateWeek(targetYmd: string) {
    router.push(`/projects/${projectId}/schedule?weekStart=${encodeURIComponent(targetYmd)}`);
  }

  function openCreateModal(dateYmd: string, startMinute = 480, endMinute = 600) {
    if (!canCreate) return;

    let effectiveStartMinute = startMinute;
    if (dateYmd === schedule.todayYmd) {
      const nowMinute = getHcmCurrentMinutes(referenceNowMs);
      if (effectiveStartMinute <= nowMinute) {
        effectiveStartMinute = Math.min(endMinute - 1, nowMinute + 1);
      }
    }

    const isMidnight = endMinute >= 1440;
    const safeDate = dateYmd > schedule.projectEndDate ? schedule.projectEndDate : dateYmd;

    setModal({
      mode: "create",
      date: safeDate,
      startTime: minutesToHhmm(effectiveStartMinute),
      endTime: isMidnight ? "23:59" : minutesToHhmm(endMinute),
      endAtMidnight: isMidnight,
      isRecurring: false,
      repeatMode: "SPECIFIC_WEEKS",
      repeatWeeks: "4",
      note: "",
      scope: "ALL_SERIES",
      errorMessage: null,
    });
  }

  function openEditModal(occ: ScheduleOccurrenceDTO) {
    const isMidnight = occ.endMinute >= 1440;
    const isUntilProjectEnd = occ.repeatUntil === schedule.projectEndDate;
    setModal({
      mode: "edit",
      occurrence: occ,
      date: occ.date,
      startTime: occ.startTime,
      endTime: isMidnight ? "23:59" : occ.endTime,
      endAtMidnight: isMidnight,
      isRecurring: occ.isRecurring,
      repeatMode:
        occ.isRecurring && isUntilProjectEnd && !occ.repeatWeeks
          ? "UNTIL_PROJECT_END"
          : "SPECIFIC_WEEKS",
      repeatWeeks: String(occ.repeatWeeks ?? 4),
      note: occ.note ?? "",
      scope: occ.isRecurring ? "THIS_WEEK" : "ALL_SERIES",
      errorMessage: null,
    });
  }

  async function handleSaveModal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;

    const effectiveEndTime = modal.endAtMidnight ? "24:00" : modal.endTime;
    const parsedRepeatWeeks =
      modal.isRecurring && modal.repeatMode === "SPECIFIC_WEEKS"
        ? Number.parseInt(modal.repeatWeeks, 10)
        : null;

    if (
      modal.isRecurring &&
      modal.repeatMode === "SPECIFIC_WEEKS" &&
      (!Number.isInteger(parsedRepeatWeeks) || (parsedRepeatWeeks ?? 0) < 1)
    ) {
      setModal({
        ...modal,
        errorMessage: "Vui lòng nhập số tuần lặp lại hợp lệ (từ 1 tuần trở lên).",
      });
      return;
    }

    setSubmitting(true);
    try {
      if (modal.mode === "create") {
        const res = await createScheduleEntryAction(projectId, {
          date: modal.date,
          startTime: modal.startTime,
          endTime: effectiveEndTime,
          isRecurring: modal.isRecurring,
          repeatWeeks: modal.isRecurring ? parsedRepeatWeeks : null,
          note: modal.note.trim() || null,
        });

        if (!res.ok) {
          setModal({ ...modal, errorMessage: res.error.message });
          toast.error(res.error.message);
          return;
        }

        toast.success("Đã ghi chú khung giờ bận.");
        setModal(null);
        router.refresh();
        return;
      }

      if (!modal.occurrence) {
        return;
      }

      const res = await updateScheduleEntryAction(projectId, modal.occurrence.entryId, {
        scope: modal.occurrence.isRecurring ? modal.scope : "ALL_SERIES",
        occurrenceDate: modal.occurrence.date,
        date: modal.date,
        startTime: modal.startTime,
        endTime: effectiveEndTime,
        isRecurring: modal.isRecurring,
        repeatWeeks: modal.isRecurring ? parsedRepeatWeeks : null,
        note: modal.note.trim() || null,
      });

      if (!res.ok) {
        setModal({ ...modal, errorMessage: res.error.message });
        toast.error(res.error.message);
        return;
      }

      toast.success("Đã cập nhật khung giờ bận.");
      setModal(null);
      router.refresh();
    } catch {
      const message = "Không thể lưu khung giờ bận. Vui lòng thử lại.";
      setModal({ ...modal, errorMessage: message });
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteFromModal() {
    if (!modal?.occurrence) return;

    setSubmitting(true);
    try {
      const res = await deleteScheduleEntryAction(projectId, modal.occurrence.entryId, {
        scope: modal.occurrence.isRecurring ? modal.scope : "ALL_SERIES",
        occurrenceDate: modal.occurrence.date,
      });

      if (!res.ok) {
        setModal({ ...modal, errorMessage: res.error.message });
        toast.error(res.error.message);
        return;
      }

      toast.success("Đã xóa khung giờ bận.");
      setModal(null);
      router.refresh();
    } catch {
      const message = "Không thể xóa khung giờ bận. Vui lòng thử lại.";
      setModal({ ...modal, errorMessage: message });
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  const isEditingReadOnly =
    modal?.mode === "edit" && modal.occurrence !== undefined && !modal.occurrence.canEdit;
  const canDeleteModal =
    modal?.mode === "edit" && modal.occurrence !== undefined && modal.occurrence.canDelete;

  const previewRepeatEndYmd = React.useMemo(() => {
    if (!modal || !modal.isRecurring || modal.repeatMode !== "SPECIFIC_WEEKS") {
      return null;
    }
    const weeks = Number.parseInt(modal.repeatWeeks, 10);
    if (!Number.isInteger(weeks) || weeks < 1 || !modal.date) {
      return null;
    }
    return computeRepeatUntilFromWeeks(modal.date, weeks);
  }, [modal]);

  const isPreviewExceedingProject =
    previewRepeatEndYmd !== null && previewRepeatEndYmd > schedule.projectEndDate;

  const defaultCreateDate =
    schedule.todayYmd > schedule.projectEndDate ? schedule.projectEndDate : schedule.todayYmd;
  const canOpenHeaderCreate = canCreate && schedule.todayYmd <= schedule.projectEndDate;

  return (
    <div className="space-y-4">
      {isArchived && (
        <Alert>
          <AlertTitle>Project đã lưu trữ (Archived · Chỉ xem)</AlertTitle>
          <AlertDescription>
            Project đang ở trạng thái ARCHIVED nên toàn bộ thao tác thêm, sửa, xóa lịch bận đã được
            khóa và các lịch từ thời điểm lưu trữ trở đi đã được xóa.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <ScheduleToolbar
          projectId={projectId}
          schedule={schedule}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selectedMemberId={selectedMemberId}
          onSelectedMemberChange={setSelectedMemberId}
          hasNightEntries={hasNightEntries}
          effectiveShowNightHours={effectiveShowNightHours}
          onToggleNightHours={() => setShowNightHours((prev) => !prev)}
          canOpenHeaderCreate={canOpenHeaderCreate}
          defaultCreateDate={defaultCreateDate}
          onNavigateWeek={navigateWeek}
          onOpenCreate={openCreateModal}
        />

        <ScheduleWeekGrid
          schedule={schedule}
          visibleBlocks={visibleBlocks}
          filteredOccurrences={filteredOccurrences}
          currentUserId={currentUserId}
          viewMode={viewMode}
          selectedMemberId={selectedMemberId}
          totalTrackableMembers={totalTrackableMembers}
          referenceNowMs={referenceNowMs}
          isArchived={isArchived}
          canCreate={canCreate}
          canManageMeetings={canManageMeetings}
          onOpenCreate={openCreateModal}
          onOpenEdit={openEditModal}
          onQuickCreateMeeting={setQuickMeetingSlot}
        />
      </Card>

      <ScheduleEntryDialog
        modal={modal}
        todayYmd={schedule.todayYmd}
        projectEndDate={schedule.projectEndDate}
        submitting={submitting}
        isEditingReadOnly={isEditingReadOnly}
        canDeleteModal={canDeleteModal}
        previewRepeatEndYmd={previewRepeatEndYmd}
        isPreviewExceedingProject={isPreviewExceedingProject}
        onClose={() => setModal(null)}
        onChange={setModal}
        onSave={handleSaveModal}
        onDelete={handleDeleteFromModal}
      />

      {quickMeetingSlot && (
        <QuickCreateMeetingDialog
          open={Boolean(quickMeetingSlot)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setQuickMeetingSlot(null);
          }}
          projectId={projectId}
          meetLinks={meetLinks}
          members={schedule.members}
          initialDate={quickMeetingSlot.date}
          initialStartTime={quickMeetingSlot.startTime}
          initialEndTime={quickMeetingSlot.endTime}
        />
      )}
    </div>
  );
}

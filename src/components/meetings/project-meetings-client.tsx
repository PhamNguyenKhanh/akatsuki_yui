"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProjectMeetingStatus, ProjectStatus } from "@prisma/client";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  cancelProjectMeetingAction,
  createMeetLinkAction,
  createProjectMeetingAction,
  deleteMeetLinkAction,
  deleteProjectMeetingAction,
  updateMeetLinkAction,
  updateProjectMeetingAction,
} from "@/modules/meetings/meeting.actions";
import {
  addMinutesToHhmm,
  type MeetLinkDTO,
  type ProjectMeetingDTO,
  type ProjectMeetingsBundleDTO,
} from "@/modules/meetings/meeting.types";
import {
  buildMeetingEditState,
  CUSTOM_MEET_LINK_VALUE,
  getDefaultStartTime,
  type LinkFormState,
  type MeetingFilter,
  type MeetingFormState,
} from "./meeting-client-helpers";
import { MeetingFormDialog } from "./meeting-form-dialog";
import { MeetingListCards } from "./meeting-list-cards";
import { MeetLinksCard } from "./meet-links-card";
import { MeetLinksDialog } from "./meet-links-dialog";

export function ProjectMeetingsClient({
  projectId,
  projectStatus,
  bundle,
}: {
  projectId: string;
  projectStatus: ProjectStatus;
  bundle: ProjectMeetingsBundleDTO;
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<MeetingFilter>("UPCOMING");
  const [meetingModal, setMeetingModal] = React.useState<MeetingFormState | null>(null);
  const [linkModal, setLinkModal] = React.useState<LinkFormState | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const isArchived = projectStatus === ProjectStatus.ARCHIVED;
  const canManage = bundle.capabilities.canManage && !isArchived;

  const eligibleMembers = React.useMemo(
    () => bundle.members.filter((m) => m.projectRole !== "INSTRUCTOR"),
    [bundle.members]
  );

  const defaultMeetLink = React.useMemo(
    () => bundle.meetLinks.find((l) => l.isDefault) ?? bundle.meetLinks[0] ?? null,
    [bundle.meetLinks]
  );

  const meetLinkIds = React.useMemo(
    () => new Set(bundle.meetLinks.map((l) => l.id)),
    [bundle.meetLinks]
  );

  const referenceNowMs = React.useMemo(() => Date.parse(bundle.nowIso), [bundle.nowIso]);

  const visibleMeetings = React.useMemo(() => {
    return bundle.meetings.filter((m) => {
      if (filter === "CANCELLED") return m.status === ProjectMeetingStatus.CANCELLED;
      if (filter === "UPCOMING") {
        return (
          m.status === ProjectMeetingStatus.SCHEDULED &&
          new Date(m.endAt).getTime() >= referenceNowMs
        );
      }
      return true;
    });
  }, [bundle.meetings, filter, referenceNowMs]);

  function openCreateMeetingModal() {
    const defaultStart = getDefaultStartTime();
    const { hhmm: defaultEnd, endAtMidnight } = addMinutesToHhmm(defaultStart, 60);
    setMeetingModal({
      mode: "create",
      title: "",
      description: "",
      date: bundle.todayYmd,
      startTime: defaultStart,
      endTime: endAtMidnight ? "23:59" : defaultEnd,
      endAtMidnight,
      selectedLinkId: defaultMeetLink ? defaultMeetLink.id : CUSTOM_MEET_LINK_VALUE,
      customUrl: "",
      participantUserIds: eligibleMembers.map((m) => m.userId),
      errorMessage: null,
    });
  }

  function openEditMeetingModal(meeting: ProjectMeetingDTO) {
    setMeetingModal(buildMeetingEditState(meeting, meetLinkIds));
  }

  function applyDurationPreset(minutes: number) {
    if (!meetingModal) return;
    const { hhmm, endAtMidnight } = addMinutesToHhmm(meetingModal.startTime, minutes);
    setMeetingModal({
      ...meetingModal,
      endTime: endAtMidnight ? "23:59" : hhmm,
      endAtMidnight,
    });
  }

  function toggleParticipant(userId: string) {
    if (!meetingModal) return;
    const exists = meetingModal.participantUserIds.includes(userId);
    const next = exists
      ? meetingModal.participantUserIds.filter((id) => id !== userId)
      : [...meetingModal.participantUserIds, userId];
    setMeetingModal({ ...meetingModal, participantUserIds: next });
  }

  async function handleSubmitMeeting(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!meetingModal) return;

    const effectiveEnd = meetingModal.endAtMidnight ? "24:00" : meetingModal.endTime;
    const isSavedLink = meetingModal.selectedLinkId !== CUSTOM_MEET_LINK_VALUE;

    setSubmitting(true);
    try {
      const payload = {
        title: meetingModal.title,
        description: meetingModal.description.trim() || null,
        date: meetingModal.date,
        startTime: meetingModal.startTime,
        endTime: effectiveEnd,
        meetLinkId: isSavedLink ? meetingModal.selectedLinkId : null,
        meetUrl: isSavedLink ? undefined : meetingModal.customUrl,
        participantUserIds: meetingModal.participantUserIds,
      };

      const result =
        meetingModal.mode === "create"
          ? await createProjectMeetingAction(projectId, payload)
          : await updateProjectMeetingAction(projectId, meetingModal.meetingId!, payload);

      if (!result.ok) {
        setMeetingModal({ ...meetingModal, errorMessage: result.error.message });
        toast.error(result.error.message);
        return;
      }

      toast.success(
        meetingModal.mode === "create" ? "Đã tạo cuộc họp thành công." : "Đã cập nhật cuộc họp."
      );
      setMeetingModal(null);
      router.refresh();
    } catch {
      const message = "Không thể lưu cuộc họp. Vui lòng thử lại.";
      setMeetingModal({ ...meetingModal, errorMessage: message });
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelMeeting(meetingId: string) {
    setSubmitting(true);
    try {
      const res = await cancelProjectMeetingAction(projectId, meetingId);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Đã hủy cuộc họp.");
      router.refresh();
    } catch {
      toast.error("Không thể hủy cuộc họp. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteMeeting(meetingId: string) {
    setSubmitting(true);
    try {
      const res = await deleteProjectMeetingAction(projectId, meetingId);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Đã xóa cuộc họp.");
      router.refresh();
    } catch {
      toast.error("Không thể xóa cuộc họp. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  function openCreateLinkModal() {
    setLinkModal({
      mode: "create",
      label: "",
      url: "",
      description: "",
      isDefault: bundle.meetLinks.length === 0,
      errorMessage: null,
    });
  }

  function openEditLinkModal(link: MeetLinkDTO) {
    setLinkModal({
      mode: "edit",
      linkId: link.id,
      label: link.label,
      url: link.url,
      description: link.description ?? "",
      isDefault: link.isDefault,
      errorMessage: null,
    });
  }

  async function handleSubmitLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!linkModal) return;

    setSubmitting(true);
    try {
      const payload = {
        label: linkModal.label,
        url: linkModal.url,
        description: linkModal.description.trim() || null,
        isDefault: linkModal.isDefault,
      };
      const res =
        linkModal.mode === "create"
          ? await createMeetLinkAction(projectId, payload)
          : await updateMeetLinkAction(projectId, linkModal.linkId!, payload);

      if (!res.ok) {
        setLinkModal({ ...linkModal, errorMessage: res.error.message });
        toast.error(res.error.message);
        return;
      }

      toast.success(
        linkModal.mode === "create" ? "Đã thêm link Google Meet." : "Đã cập nhật link Google Meet."
      );
      setLinkModal(null);
      router.refresh();
    } catch {
      const message = "Không thể lưu link Google Meet. Vui lòng thử lại.";
      setLinkModal({ ...linkModal, errorMessage: message });
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteLink(linkId: string) {
    setSubmitting(true);
    try {
      const res = await deleteMeetLinkAction(projectId, linkId);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Đã xóa link Google Meet.");
      router.refresh();
    } catch {
      toast.error("Không thể xóa link Google Meet. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Đã sao chép link Google Meet.");
    } catch {
      toast.error("Không thể sao chép tự động, vui lòng copy trực tiếp.");
    }
  }

  return (
    <div className="space-y-6">
      {isArchived && (
        <Alert>
          <AlertTitle>Project đã lưu trữ (Archived · Chỉ xem)</AlertTitle>
          <AlertDescription>
            Project đang ở trạng thái ARCHIVED nên không thể tạo, sửa hoặc hủy cuộc họp / link Meet.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <MeetingListCards
          projectId={projectId}
          isArchived={isArchived}
          canManage={canManage}
          submitting={submitting}
          filter={filter}
          onFilterChange={setFilter}
          visibleMeetings={visibleMeetings}
          referenceNowMs={referenceNowMs}
          onOpenCreate={openCreateMeetingModal}
          onOpenEdit={openEditMeetingModal}
          onCancel={handleCancelMeeting}
          onDelete={handleDeleteMeeting}
          onCopyUrl={copyUrl}
        />

        <MeetLinksCard
          meetLinks={bundle.meetLinks}
          canManage={canManage}
          submitting={submitting}
          onOpenCreate={openCreateLinkModal}
          onOpenEdit={openEditLinkModal}
          onDelete={handleDeleteLink}
          onCopyUrl={copyUrl}
        />
      </div>

      <MeetingFormDialog
        meetingModal={meetingModal}
        todayYmd={bundle.todayYmd}
        meetLinks={bundle.meetLinks}
        eligibleMembers={eligibleMembers}
        submitting={submitting}
        onClose={() => setMeetingModal(null)}
        onChange={setMeetingModal}
        onApplyDurationPreset={applyDurationPreset}
        onToggleParticipant={toggleParticipant}
        onSubmit={handleSubmitMeeting}
      />

      <MeetLinksDialog
        linkModal={linkModal}
        submitting={submitting}
        onClose={() => setLinkModal(null)}
        onChange={setLinkModal}
        onSubmit={handleSubmitLink}
      />
    </div>
  );
}

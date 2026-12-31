import type { ProjectMeetingDTO } from "@/modules/meetings/meeting.types";

export const CUSTOM_MEET_LINK_VALUE = "__CUSTOM__";

export type MeetingFilter = "UPCOMING" | "ALL" | "CANCELLED";

export interface MeetingFormState {
  mode: "create" | "edit";
  meetingId?: string;
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  endAtMidnight: boolean;
  selectedLinkId: string;
  customUrl: string;
  participantUserIds: string[];
  errorMessage: string | null;
}

export interface LinkFormState {
  mode: "create" | "edit";
  linkId?: string;
  label: string;
  url: string;
  description: string;
  isDefault: boolean;
  errorMessage: string | null;
}

export function getDefaultStartTime(): string {
  const now = new Date();
  const hcmMs = now.getTime() + 7 * 60 * 60 * 1000;
  const hcm = new Date(hcmMs);
  const roundedMinutes = Math.ceil((hcm.getUTCHours() * 60 + hcm.getUTCMinutes() + 15) / 15) * 15;
  if (roundedMinutes >= 23 * 60) {
    return "09:00";
  }
  const hh = String(Math.floor(roundedMinutes / 60)).padStart(2, "0");
  const mm = String(roundedMinutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function buildMeetingEditState(
  meeting: ProjectMeetingDTO,
  meetLinkIds: ReadonlySet<string>
): MeetingFormState {
  const isMidnight = meeting.endMinute >= 1440;
  const hasMatchedSavedLink = Boolean(meeting.meetLinkId && meetLinkIds.has(meeting.meetLinkId));

  return {
    mode: "edit",
    meetingId: meeting.id,
    title: meeting.title,
    description: meeting.description ?? "",
    date: meeting.date,
    startTime: meeting.startTime,
    endTime: isMidnight ? "23:59" : meeting.endTime,
    endAtMidnight: isMidnight,
    selectedLinkId: hasMatchedSavedLink ? meeting.meetLinkId! : CUSTOM_MEET_LINK_VALUE,
    customUrl: hasMatchedSavedLink ? "" : meeting.meetUrl,
    participantUserIds: meeting.participants.map((p) => p.userId),
    errorMessage: null,
  };
}

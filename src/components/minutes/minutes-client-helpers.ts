import {
  buildDefaultMinutesFileName,
  buildDefaultMinutesTitle,
  formatDurationForMinutes,
  resolveParticipantsWithRoster,
} from "@/modules/minutes/minutes.matcher";
import type {
  MeetingMinutesDTO,
  MinutesMeetingOptionDTO,
  MinutesStudentEntry,
  ProjectMinutesBundleDTO,
} from "@/modules/minutes/minutes.types";

export interface MinutesFormState {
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

export function parseHhmmToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 24 || m < 0 || m > 59 || (h === 24 && m > 0)) return null;
  return h * 60 + m;
}

export function buildInitialFormFromMeeting(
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

export function buildFormFromMinutes(minutes: MeetingMinutesDTO): MinutesFormState {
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

export interface MinutesStudentEntry {
  userId?: string | null;
  fullName: string;
  studentCode: string;
}

export interface ProjectMinutesConfigDTO {
  id: string | null;
  projectId: string;
  classCode: string;
  proposedTitle: string;
  supervisingLecturer: string;
  defaultLocation: string;
  studentRoster: MinutesStudentEntry[];
  updatedAt: string | null;
}

export interface MeetingMinutesDTO {
  id: string;
  projectId: string;
  meetingId: string | null;
  meetingTitle: string | null;
  title: string;
  fileName: string;
  meetingDate: string; // YYYY-MM-DD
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
  createdBy: {
    id: string;
    fullName: string;
  };
  updatedBy: {
    id: string;
    fullName: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface MinutesMeetingOptionDTO {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  meetUrl: string;
  locationLabel: string | null;
  participants: Array<{
    userId: string;
    fullName: string;
    email: string;
  }>;
}

export interface ProjectMinutesBundleDTO {
  projectId: string;
  projectName: string;
  instructorName: string | null;
  config: ProjectMinutesConfigDTO;
  minutesList: MeetingMinutesDTO[];
  meetings: MinutesMeetingOptionDTO[];
  members: Array<{
    userId: string;
    fullName: string;
    email: string;
    projectRole: string;
  }>;
  capabilities: {
    canEditMinutes: boolean;
    canEditConfig: boolean;
  };
}

import { describe, expect, it } from "vitest";
import { generateMeetingMinutesDocxBuffer } from "@/modules/minutes/minutes.docx";
import {
  buildDefaultMinutesFileName,
  buildDefaultMinutesTitle,
  formatDateDdMmYyyy,
  formatDurationForMinutes,
  matchParticipantToRoster,
  normalizeVietnameseName,
  resolveParticipantsWithRoster,
  sanitizeMinutesFileName,
} from "@/modules/minutes/minutes.matcher";
import type { MeetingMinutesDTO, MinutesStudentEntry } from "@/modules/minutes/minutes.types";

const SAMPLE_ROSTER: MinutesStudentEntry[] = [
  { userId: "u1", fullName: "Nguyen Tan Minh", studentCode: "CE180111" },
  { userId: null, fullName: "Nguyễn Văn A", studentCode: "CE181699" },
  { userId: null, fullName: "Mai Hoàng An", studentCode: "CE180552" },
  { userId: null, fullName: "Dương Nhật Anh", studentCode: "CE181079" },
];

describe("minutes.matcher", () => {
  it("normalizes Vietnamese names with diacritics and đ/Đ", () => {
    expect(normalizeVietnameseName("Đặng Nhật Ánh")).toBe("dang nhat anh");
    expect(normalizeVietnameseName("  A   Nguyễn  ")).toBe("a nguyen");
  });

  it("matches participant to roster by userId, reordered Vietnamese name, and email studentCode", () => {
    expect(
      matchParticipantToRoster(
        { userId: "u1", fullName: "Random Display", email: "other@fpt.edu.vn" },
        SAMPLE_ROSTER
      )?.studentCode
    ).toBe("CE180111");

    expect(
      matchParticipantToRoster(
        { userId: "u2", fullName: "a nguyễn", email: "anv@fpt.edu.vn" },
        SAMPLE_ROSTER
      )
    ).toEqual({ userId: null, fullName: "Nguyễn Văn A", studentCode: "CE181699" });

    expect(
      matchParticipantToRoster(
        { userId: "u3", fullName: "Hoang An", email: "anmh@fpt.edu.vn" },
        SAMPLE_ROSTER
      )?.studentCode
    ).toBe("CE180552");

    expect(
      matchParticipantToRoster(
        { userId: "u4", fullName: "Unknown Nickname", email: "anhdnce181079@fpt.edu.vn" },
        SAMPLE_ROSTER
      )?.studentCode
    ).toBe("CE181079");
  });

  it("resolves participants excluding lecturer and keeping unmatched participants", () => {
    const result = resolveParticipantsWithRoster(
      [
        { userId: "lec", fullName: "Nguyen Thien Nhon", email: "nhon@fpt.edu.vn" },
        { userId: "u2", fullName: "A Nguyễn", email: "a@fpt.edu.vn" },
        { userId: "u5", fullName: "Le Khac Huy", email: "huy@fpt.edu.vn" },
      ],
      SAMPLE_ROSTER,
      ["Nguyen Thien Nhon"]
    );

    expect(result).toEqual([
      { userId: "u2", fullName: "Nguyễn Văn A", studentCode: "CE181699" },
      { userId: "u5", fullName: "Le Khac Huy", studentCode: "" },
    ]);
  });

  it("formats duration, dates, titles, and filenames properly", () => {
    expect(formatDurationForMinutes(18 * 60, 19 * 60 + 25)).toBe("1 hours 25 minutes");
    expect(formatDurationForMinutes(18 * 60, 18 * 60 + 45)).toBe("45 minutes");
    expect(formatDateDdMmYyyy("2026-05-11")).toBe("11/05/2026");
    expect(buildDefaultMinutesTitle("Graduation Project Guidance - Session 1")).toBe(
      "MEETING MINUTES – GRADUATION PROJECT GUIDANCE - SESSION 1"
    );
    expect(buildDefaultMinutesFileName("Session 1 / Review", "2026-05-11")).toBe(
      "Session 1 - Review (11-05-2026)"
    );
    expect(sanitizeMinutesFileName("  My:Minutes.docx  ")).toBe("My-Minutes");
  });

  it("generates a valid .docx buffer for a MeetingMinutesDTO", async () => {
    const sampleMinutes: MeetingMinutesDTO = {
      id: "m1",
      projectId: "p1",
      meetingId: null,
      meetingTitle: null,
      title: "MEETING MINUTES – GRADUATION PROJECT GUIDANCE – SESSION 1",
      fileName: "Session-1",
      meetingDate: "2026-05-11",
      startTime: "18:00",
      endTime: "19:25",
      durationText: "1 hours 25 minutes",
      location: "Meeting Online",
      supervisingLecturer: "Nguyen Thien Nhon",
      students: [
        { userId: "u1", fullName: "Nguyen Tan Minh", studentCode: "CE180111" },
        { userId: "u2", fullName: "Vo Truong Nhat Dang", studentCode: "CE181699" },
      ],
      classCode: "SEP490_09",
      proposedTitle: "Borrowed Shapes",
      guidanceContent: "Finalize software development model.\nReview reports 1 and 2.",
      conclusion: "The project theme was clearly defined.",
      lecturerSigner: "Nguyen Thien Nhon",
      studentSigner: "Vo Truong Nhat Dang",
      createdBy: { id: "u1", fullName: "Nguyen Tan Minh" },
      updatedBy: null,
      createdAt: "2026-05-11T12:00:00.000Z",
      updatedAt: "2026-05-11T12:00:00.000Z",
    };

    const buffer = await generateMeetingMinutesDocxBuffer(sampleMinutes);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);
    // DOCX is a ZIP archive starting with "PK"
    expect(buffer.subarray(0, 2).toString("utf8")).toBe("PK");
  });
});

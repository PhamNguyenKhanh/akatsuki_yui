import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";

export const minutesStudentEntrySchema = z.object({
  userId: uuidSchema.nullable().optional(),
  fullName: z.string().trim().min(1, "Họ tên sinh viên không được để trống.").max(150),
  studentCode: z.string().trim().max(40).default(""),
});

export const upsertProjectMinutesConfigSchema = z.object({
  classCode: z.string().trim().max(80).default(""),
  proposedTitle: z.string().trim().max(250).default(""),
  supervisingLecturer: z.string().trim().max(150).default(""),
  defaultLocation: z.string().trim().max(150).default("Meeting Online"),
  studentRoster: z.array(minutesStudentEntrySchema).max(50).default([]),
});

export const meetingMinutesPayloadSchema = z.object({
  meetingId: uuidSchema.nullable().optional(),
  title: z.string().trim().min(1, "Tiêu đề biên bản không được để trống.").max(250),
  fileName: z.string().trim().min(1, "Tên file xuất không được để trống.").max(250),
  meetingDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày họp phải có định dạng YYYY-MM-DD."),
  startTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Giờ bắt đầu phải có định dạng HH:mm."),
  endTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Giờ kết thúc phải có định dạng HH:mm."),
  durationText: z.string().trim().min(1, "Thời lượng không được để trống.").max(100),
  location: z.string().trim().min(1, "Địa điểm không được để trống.").max(200),
  supervisingLecturer: z.string().trim().max(150).default(""),
  students: z.array(minutesStudentEntrySchema).max(50).default([]),
  classCode: z.string().trim().max(80).default(""),
  proposedTitle: z.string().trim().max(250).default(""),
  guidanceContent: z.string().trim().min(1, "Nội dung hướng dẫn không được để trống.").max(20000),
  conclusion: z.string().trim().max(10000).default(""),
  lecturerSigner: z.string().trim().max(150).default(""),
  studentSigner: z.string().trim().max(150).default(""),
});

export type UpsertProjectMinutesConfigInput = z.infer<typeof upsertProjectMinutesConfigSchema>;
export type MeetingMinutesPayloadInput = z.infer<typeof meetingMinutesPayloadSchema>;

import { z } from "zod";

export const standupDateYmdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày check-in phải đúng định dạng YYYY-MM-DD.");

export const upsertDailyStandupSchema = z.object({
  yesterdaySummary: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tóm tắt công việc đã làm hôm qua.")
    .max(2000, "Nội dung 'Hôm qua xong gì' tối đa 2000 ký tự."),
  todayPlan: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập kế hoạch công việc hôm nay.")
    .max(2000, "Nội dung 'Hôm nay làm gì' tối đa 2000 ký tự."),
  blockers: z
    .string()
    .trim()
    .max(1000, "Nội dung 'Đang bị block' tối đa 1000 ký tự.")
    .optional()
    .nullable(),
});

export type UpsertDailyStandupInput = z.infer<typeof upsertDailyStandupSchema>;

import { z } from "zod";
import { diffYmdDays, isValidYmd } from "@/lib/timezone";

export const WEEKLY_REPORT_MAX_SPAN_DAYS = 90;

const ymdSchema = z
  .string()
  .trim()
  .refine((v) => isValidYmd(v), {
    message: "Ngày phải đúng định dạng YYYY-MM-DD hợp lệ.",
  });

const baseBranchSchema = z
  .string()
  .trim()
  .min(1, "Nhánh đối chiếu không được để trống.")
  .max(100, "Tên nhánh tối đa 100 ký tự.")
  .regex(/^[A-Za-z0-9._/-]+$/, "Tên nhánh GitHub chứa ký tự không hợp lệ.");

function parseBooleanQuery(raw: unknown): unknown {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "string") {
    const lower = raw.trim().toLowerCase();
    if (lower === "true" || lower === "1") return true;
    if (lower === "false" || lower === "0") return false;
  }
  return raw;
}

export const weeklyReportGenerateQuerySchema = z
  .object({
    from: ymdSchema,
    to: ymdSchema,
    baseBranch: baseBranchSchema.default("dev"),
    excludePromotionMerges: z.preprocess(parseBooleanQuery, z.boolean()).default(true),
  })
  .superRefine((data, ctx) => {
    if (!isValidYmd(data.from) || !isValidYmd(data.to)) return;
    const delta = diffYmdDays(data.from, data.to);
    if (delta < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.",
      });
      return;
    }
    if (delta + 1 > WEEKLY_REPORT_MAX_SPAN_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: `Khoảng thời gian tổng hợp Báo cáo tuần tối đa là ${WEEKLY_REPORT_MAX_SPAN_DAYS} ngày.`,
      });
    }
  });

export type WeeklyReportGenerateQueryInput = z.infer<typeof weeklyReportGenerateQuerySchema>;

export const saveWeeklyReportSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Tiêu đề báo cáo tuần không được để trống.")
      .max(200, "Tiêu đề báo cáo tối đa 200 ký tự."),
    fromDate: ymdSchema,
    toDate: ymdSchema,
    baseBranch: baseBranchSchema,
    status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
    markdownContent: z
      .string()
      .trim()
      .min(1, "Nội dung Markdown không được để trống.")
      .max(100000, "Nội dung báo cáo vượt quá giới hạn cho phép."),
    zaloContent: z
      .string()
      .trim()
      .min(1, "Nội dung định dạng Zalo không được để trống.")
      .max(50000, "Nội dung Zalo vượt quá giới hạn cho phép."),
    reportPayload: z.record(z.string(), z.unknown()),
  })
  .superRefine((data, ctx) => {
    if (!isValidYmd(data.fromDate) || !isValidYmd(data.toDate)) return;
    if (diffYmdDays(data.fromDate, data.toDate) < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["toDate"],
        message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.",
      });
    }
  });

export type SaveWeeklyReportInput = z.infer<typeof saveWeeklyReportSchema>;

export const updateWeeklyReportSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Tiêu đề báo cáo tuần không được để trống.")
      .max(200, "Tiêu đề báo cáo tối đa 200 ký tự.")
      .optional(),
    status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
    markdownContent: z
      .string()
      .trim()
      .min(1, "Nội dung Markdown không được để trống.")
      .max(100000, "Nội dung báo cáo vượt quá giới hạn cho phép.")
      .optional(),
    zaloContent: z
      .string()
      .trim()
      .min(1, "Nội dung định dạng Zalo không được để trống.")
      .max(50000, "Nội dung Zalo vượt quá giới hạn cho phép.")
      .optional(),
    reportPayload: z.record(z.string(), z.unknown()).optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.status !== undefined ||
      data.markdownContent !== undefined ||
      data.zaloContent !== undefined ||
      data.reportPayload !== undefined,
    { message: "Cần ít nhất một trường dữ liệu để cập nhật Báo cáo tuần." }
  );

export type UpdateWeeklyReportInput = z.infer<typeof updateWeeklyReportSchema>;

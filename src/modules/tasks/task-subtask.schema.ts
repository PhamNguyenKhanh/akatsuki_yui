import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";

export const MAX_SUBTASK_TITLE_LENGTH = 255;
export const MAX_SUBTASK_BATCH_SIZE = 30;

const LEADING_BULLET_OR_PREFIX_REGEX = /^\s*(?:[-*•▪▫◦‣⁃–—+]|\d+[.)]|\[[\sxX✓✔]?\]|[☐☑✅✔⬜🟩])\s*/;

export interface ParsedBulkSubtasksResult {
  items: string[];
  totalDetected: number;
  truncatedCount: number;
}

/**
 * Strips common Zalo / Notion / Markdown bullet, numbering, and checkbox prefixes
 * from a single pasted line (supports chained prefixes like `- [ ] Task` or `1. [x] Task`).
 */
export function cleanSubtaskLine(rawLine: string): string {
  let current = rawLine.trim();
  let guard = 0;
  while (guard < 5 && LEADING_BULLET_OR_PREFIX_REGEX.test(current)) {
    const next = current.replace(LEADING_BULLET_OR_PREFIX_REGEX, "").trim();
    if (next === current) break;
    current = next;
    guard += 1;
  }
  if (current.length > MAX_SUBTASK_TITLE_LENGTH) {
    return current.slice(0, MAX_SUBTASK_TITLE_LENGTH).trim();
  }
  return current;
}

/**
 * Splits multiline pasted text into cleaned subtask titles, ignoring blank lines
 * and capping the batch to `maxItems` (default 30).
 */
export function parseBulkSubtaskLines(
  rawText: string,
  maxItems: number = MAX_SUBTASK_BATCH_SIZE
): ParsedBulkSubtasksResult {
  const cleanedLines = rawText
    .split(/\r?\n/)
    .map(cleanSubtaskLine)
    .filter((line) => line.length > 0);

  const totalDetected = cleanedLines.length;
  const items = cleanedLines.slice(0, maxItems);
  const truncatedCount = Math.max(0, totalDetected - items.length);

  return {
    items,
    totalDetected,
    truncatedCount,
  };
}

export const subtaskTitleSchema = z
  .string()
  .trim()
  .min(1, "Tên đầu việc không được để trống.")
  .max(MAX_SUBTASK_TITLE_LENGTH, "Tên đầu việc không được vượt quá 255 ký tự.");

export const createTaskSubtaskSchema = z.object({
  title: subtaskTitleSchema,
});

export const createTaskSubtasksBatchSchema = z.object({
  titles: z
    .array(subtaskTitleSchema)
    .min(1, "Cần ít nhất 1 đầu việc hợp lệ để thêm hàng loạt.")
    .max(
      MAX_SUBTASK_BATCH_SIZE,
      `Chỉ có thể thêm tối đa ${MAX_SUBTASK_BATCH_SIZE} đầu việc trong một lần.`
    ),
});

export const toggleTaskSubtaskSchema = z.object({
  isCompleted: z.boolean(),
});

export const reorderTaskSubtasksSchema = z.object({
  orderedSubtaskIds: z
    .array(uuidSchema)
    .min(1, "Danh sách sắp xếp đầu việc không được để trống.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Danh sách sắp xếp chứa đầu việc bị trùng lặp.",
    }),
});

export type CreateTaskSubtaskInput = z.infer<typeof createTaskSubtaskSchema>;
export type CreateTaskSubtasksBatchInput = z.infer<typeof createTaskSubtasksBatchSchema>;
export type ReorderTaskSubtasksInput = z.infer<typeof reorderTaskSubtasksSchema>;

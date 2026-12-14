import { TaskPriority } from "@prisma/client";
import { z } from "zod";
import { isValidYmd, parseHcmEndDateInput } from "@/lib/timezone";
import { uuidSchema } from "@/lib/validations/common";
import { MAX_SUBTASK_BATCH_SIZE, subtaskTitleSchema } from "@/modules/tasks/task-subtask.schema";

export const MAX_BULK_IMPORT_TASKS = 50;
export const MIN_IMPORT_TITLE_LENGTH = 3;
export const MAX_IMPORT_TITLE_LENGTH = 200;
export const MAX_IMPORT_DESCRIPTION_LENGTH = 5000;
export const MAX_IMPORT_ESTIMATE_HOURS = 10000;
export const MAX_IMPORT_SUBTASKS_PER_TASK = MAX_SUBTASK_BATCH_SIZE;

const YMD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const PRIORITY_VALUES = new Set<string>([
  TaskPriority.LOW,
  TaskPriority.MEDIUM,
  TaskPriority.HIGH,
  TaskPriority.CRITICAL,
]);

export const importTaskPrioritySchema = z.preprocess(
  (raw) => {
    if (typeof raw === "string") {
      const normalized = raw.trim().toUpperCase();
      if (normalized.length > 0) {
        return normalized;
      }
    }
    return raw;
  },
  z.enum([TaskPriority.LOW, TaskPriority.MEDIUM, TaskPriority.HIGH, TaskPriority.CRITICAL], {
    message: "Độ ưu tiên phải là LOW, MEDIUM, HIGH hoặc CRITICAL.",
  })
);

const importTaskDescriptionSchema = z
  .string({ message: "Mô tả Task phải là chuỗi ký tự." })
  .trim()
  .max(
    MAX_IMPORT_DESCRIPTION_LENGTH,
    `Mô tả Task không được vượt quá ${MAX_IMPORT_DESCRIPTION_LENGTH} ký tự.`
  )
  .nullable()
  .optional()
  .transform((value) => {
    if (value === undefined || value === null) return null;
    return value.length > 0 ? value : null;
  });

const importTaskDeadlineSchema = z.preprocess(
  (raw) => {
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (!trimmed) return undefined;
      if (YMD_PATTERN.test(trimmed)) {
        if (!isValidYmd(trimmed)) {
          return Number.NaN;
        }
        return parseHcmEndDateInput(trimmed);
      }
      return trimmed;
    }
    return raw;
  },
  z.coerce
    .date({ message: "Deadline không hợp lệ (dùng YYYY-MM-DD hoặc ISO datetime)." })
    .refine((value) => !Number.isNaN(value.getTime()), {
      message: "Deadline không hợp lệ (dùng YYYY-MM-DD hoặc ISO datetime).",
    })
);

const importTaskEstimateHoursSchema = z.preprocess(
  (raw) => {
    if (raw === undefined || raw === null || raw === "") return null;
    if (typeof raw === "number") return raw;
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      return Number(trimmed);
    }
    return raw;
  },
  z
    .union([
      z.null(),
      z
        .number({ message: "Estimate Hours phải là một số hợp lệ." })
        .finite("Estimate Hours phải là một số hữu hạn.")
        .min(0, "Estimate Hours không được âm.")
        .max(
          MAX_IMPORT_ESTIMATE_HOURS,
          `Estimate Hours không được vượt quá ${MAX_IMPORT_ESTIMATE_HOURS} giờ.`
        )
        .transform((val) => Math.round(val * 100) / 100),
    ])
    .optional()
    .transform((value) => (value === undefined ? null : value))
);

export const importTaskItemSchema = z.object({
  title: z
    .string({ message: "Tiêu đề Task không được để trống." })
    .trim()
    .min(MIN_IMPORT_TITLE_LENGTH, `Tiêu đề Task phải có ít nhất ${MIN_IMPORT_TITLE_LENGTH} ký tự.`)
    .max(
      MAX_IMPORT_TITLE_LENGTH,
      `Tiêu đề Task không được vượt quá ${MAX_IMPORT_TITLE_LENGTH} ký tự.`
    ),
  description: importTaskDescriptionSchema,
  priority: importTaskPrioritySchema.default(TaskPriority.MEDIUM),
  deadline: importTaskDeadlineSchema,
  estimateHours: importTaskEstimateHoursSchema,
  subtasks: z
    .array(subtaskTitleSchema, { message: "Danh sách subtasks phải là một mảng chuỗi." })
    .max(
      MAX_IMPORT_SUBTASKS_PER_TASK,
      `Mỗi Task chỉ được có tối đa ${MAX_IMPORT_SUBTASKS_PER_TASK} subtasks.`
    )
    .optional()
    .default([]),
});

export const bulkImportTasksSchema = z.object({
  tasks: z
    .array(importTaskItemSchema, { message: "Danh sách tasks phải là một mảng hợp lệ." })
    .min(1, "Cần ít nhất 1 Task để import.")
    .max(
      MAX_BULK_IMPORT_TASKS,
      `Chỉ có thể import tối đa ${MAX_BULK_IMPORT_TASKS} Tasks trong một lần.`
    ),
  sprintId: uuidSchema.nullable().optional(),
});

export type ImportTaskItemParsed = z.infer<typeof importTaskItemSchema>;
export type BulkImportTasksParsed = z.infer<typeof bulkImportTasksSchema>;

export interface ImportTaskPayloadItem {
  title: string;
  description: string | null;
  priority: TaskPriority;
  deadline: string;
  estimateHours: number | null;
  subtasks: string[];
}

export type ImportFormatMode = "auto" | "json" | "markdown";
export type DetectedImportFormat = "json" | "markdown";

export interface TaskImportDefaults {
  deadlineYmd: string;
  priority: TaskPriority;
}

export interface ParsedImportRow {
  rowIndex: number;
  rawTitle: string;
  displayPriority: string;
  displayDeadline: string;
  displayEstimateHours: string;
  subtaskCount: number;
  errors: string[];
  isValid: boolean;
  payload: ImportTaskPayloadItem | null;
}

export interface ParsedImportResult {
  detectedFormat: DetectedImportFormat;
  rows: ParsedImportRow[];
  totalDetected: number;
  parseError: string | null;
}

interface RawCandidateTask {
  title?: unknown;
  description?: unknown;
  priority?: unknown;
  deadline?: unknown;
  estimateHours?: unknown;
  subtasks?: unknown;
}

/**
 * Strips an outer Markdown code fence (e.g. ```json ... ``` or ```markdown ... ```)
 * if the user copied a fenced block directly from an AI response.
 */
export function stripMarkdownCodeFence(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = /^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/.exec(trimmed);
  if (fenceMatch && typeof fenceMatch[1] === "string") {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

export function detectImportFormat(rawText: string): DetectedImportFormat {
  const cleaned = stripMarkdownCodeFence(rawText);
  if (cleaned.startsWith("[") || cleaned.startsWith("{")) {
    return "json";
  }
  return "markdown";
}

function parseEstimateToken(token: string): { matched: boolean; value: unknown } {
  const trimmed = token.trim();
  const hoursMatch = /^(-?\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hour|hours|giờ|gio)$/i.exec(trimmed);
  if (hoursMatch && hoursMatch[1]) {
    const numeric = Number(hoursMatch[1].replace(",", "."));
    return { matched: true, value: numeric };
  }
  return { matched: false, value: undefined };
}

function looksLikeDateToken(token: string): boolean {
  const trimmed = token.trim();
  return (
    /^\d{4}-\d{1,2}-\d{1,2}(?:[T\s].*)?$/.test(trimmed) || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)
  );
}

function parseMarkdownHeader(
  headerLine: string,
  defaults: TaskImportDefaults
): Pick<RawCandidateTask, "title" | "priority" | "deadline" | "estimateHours"> {
  let working = headerLine.trim();
  let priority: unknown = defaults.priority;

  const priorityMatch = /^\[([a-zA-Z0-9_-]+)\]\s*(.*)$/.exec(working);
  if (priorityMatch && priorityMatch[1] !== undefined) {
    const candidatePriority = priorityMatch[1].trim().toUpperCase();
    if (PRIORITY_VALUES.has(candidatePriority)) {
      priority = candidatePriority;
      working = (priorityMatch[2] ?? "").trim();
    } else {
      // Keep unknown bracketed token as explicit invalid priority so user sees clear error
      priority = candidatePriority;
      working = (priorityMatch[2] ?? "").trim();
    }
  }

  const parts = working
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length <= 1) {
    return {
      title: parts[0] ?? "",
      priority,
      deadline: defaults.deadlineYmd,
      estimateHours: null,
    };
  }

  let deadline: unknown = defaults.deadlineYmd;
  let estimateHours: unknown = null;
  const titleParts: string[] = [parts[0]];

  for (let i = 1; i < parts.length; i += 1) {
    const token = parts[i];
    const estimateParsed = parseEstimateToken(token);
    if (estimateParsed.matched) {
      estimateHours = estimateParsed.value;
      continue;
    }

    if (looksLikeDateToken(token)) {
      deadline = token;
      continue;
    }

    // If token looks like a malformed priority/metadata or extra pipe segment,
    // treat trailing non-date/non-estimate token as part of title unless it's clearly a bad date.
    titleParts.push(token);
  }

  return {
    title: titleParts.join(" | ").trim(),
    priority,
    deadline,
    estimateHours,
  };
}

function parseMarkdownToCandidates(
  cleanedText: string,
  defaults: TaskImportDefaults
): RawCandidateTask[] {
  const lines = cleanedText.split(/\r?\n/);
  const sections: { header: string; bodyLines: string[] }[] = [];
  let currentSection: { header: string; bodyLines: string[] } | null = null;

  for (const line of lines) {
    // Match level-2 headings `## ...` (not `### ...`)
    const h2Match = /^##(?!#)\s*(.*)$/.exec(line);
    if (h2Match) {
      if (currentSection) {
        sections.push(currentSection);
      }
      currentSection = {
        header: (h2Match[1] ?? "").trim(),
        bodyLines: [],
      };
      continue;
    }

    // Ignore everything before the first `##` (e.g. `# Title` or intro text)
    if (!currentSection) {
      continue;
    }

    currentSection.bodyLines.push(line);
  }

  if (currentSection) {
    sections.push(currentSection);
  }

  return sections.map((section) => {
    const headerFields = parseMarkdownHeader(section.header, defaults);
    const subtasks: string[] = [];
    const descriptionLines: string[] = [];

    for (const rawLine of section.bodyLines) {
      const checkboxMatch = /^\s*[-*]\s+\[([ xX])\]\s*(.*)$/.exec(rawLine);
      if (checkboxMatch) {
        const subtaskTitle = (checkboxMatch[2] ?? "").trim();
        if (subtaskTitle.length > 0) {
          subtasks.push(subtaskTitle);
        }
        continue;
      }
      descriptionLines.push(rawLine);
    }

    const descriptionText = descriptionLines.join("\n").trim();

    return {
      ...headerFields,
      description: descriptionText.length > 0 ? descriptionText : null,
      subtasks,
    };
  });
}

function normalizeJsonCandidate(
  rawItem: unknown,
  defaults: TaskImportDefaults
): RawCandidateTask | null {
  if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
    return null;
  }

  const record = rawItem as Record<string, unknown>;
  const hasPriority =
    record.priority !== undefined &&
    record.priority !== null &&
    !(typeof record.priority === "string" && record.priority.trim() === "");
  const hasDeadline =
    record.deadline !== undefined &&
    record.deadline !== null &&
    !(typeof record.deadline === "string" && record.deadline.trim() === "");

  return {
    title: record.title,
    description: record.description ?? null,
    priority: hasPriority ? record.priority : defaults.priority,
    deadline: hasDeadline ? record.deadline : defaults.deadlineYmd,
    estimateHours: record.estimateHours ?? null,
    subtasks: record.subtasks ?? [],
  };
}

function validateCandidateRow(
  candidate: RawCandidateTask | null,
  rowIndex: number
): ParsedImportRow {
  if (!candidate) {
    return {
      rowIndex,
      rawTitle: "(Không phải object)",
      displayPriority: "-",
      displayDeadline: "-",
      displayEstimateHours: "-",
      subtaskCount: 0,
      errors: ["Mỗi phần tử task phải là một JSON object hợp lệ."],
      isValid: false,
      payload: null,
    };
  }

  const rawTitle = typeof candidate.title === "string" ? candidate.title.trim() : "";
  const displayPriority =
    typeof candidate.priority === "string" ? candidate.priority.trim().toUpperCase() : "-";
  const displayDeadline = typeof candidate.deadline === "string" ? candidate.deadline.trim() : "-";
  const displayEstimateHours =
    candidate.estimateHours === null ||
    candidate.estimateHours === undefined ||
    candidate.estimateHours === ""
      ? "-"
      : String(candidate.estimateHours);
  const subtaskCount = Array.isArray(candidate.subtasks) ? candidate.subtasks.length : 0;

  const parsed = importTaskItemSchema.safeParse(candidate);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    });

    return {
      rowIndex,
      rawTitle: rawTitle || "(Trống)",
      displayPriority: displayPriority || "-",
      displayDeadline: displayDeadline || "-",
      displayEstimateHours,
      subtaskCount,
      errors,
      isValid: false,
      payload: null,
    };
  }

  const valid = parsed.data;
  return {
    rowIndex,
    rawTitle: valid.title,
    displayPriority: valid.priority,
    displayDeadline:
      typeof candidate.deadline === "string" && YMD_PATTERN.test(candidate.deadline.trim())
        ? candidate.deadline.trim()
        : valid.deadline.toISOString(),
    displayEstimateHours: valid.estimateHours !== null ? `${valid.estimateHours}h` : "-",
    subtaskCount: valid.subtasks.length,
    errors: [],
    isValid: true,
    payload: {
      title: valid.title,
      description: valid.description,
      priority: valid.priority,
      deadline: valid.deadline.toISOString(),
      estimateHours: valid.estimateHours,
      subtasks: valid.subtasks,
    },
  };
}

export function parseImportInput(
  rawText: string,
  options: {
    mode: ImportFormatMode;
    defaults: TaskImportDefaults;
  }
): ParsedImportResult {
  const cleaned = stripMarkdownCodeFence(rawText);
  const detectedFormat: DetectedImportFormat =
    options.mode === "auto" ? detectImportFormat(cleaned) : options.mode;

  if (cleaned.length === 0) {
    return {
      detectedFormat,
      rows: [],
      totalDetected: 0,
      parseError: null,
    };
  }

  let candidates: Array<RawCandidateTask | null> = [];

  if (detectedFormat === "json") {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      return {
        detectedFormat,
        rows: [],
        totalDetected: 0,
        parseError:
          "JSON không hợp lệ. Kiểm tra lại dấu ngoặc, dấu phẩy hoặc chuyển sang tab Markdown.",
      };
    }

    let rawArray: unknown[] | null = null;
    if (Array.isArray(parsedJson)) {
      rawArray = parsedJson;
    } else if (
      parsedJson &&
      typeof parsedJson === "object" &&
      Array.isArray((parsedJson as Record<string, unknown>).tasks)
    ) {
      rawArray = (parsedJson as Record<string, unknown>).tasks as unknown[];
    }

    if (!rawArray) {
      return {
        detectedFormat,
        rows: [],
        totalDetected: 0,
        parseError: 'JSON phải là một mảng `[...]` hoặc object có dạng `{ "tasks": [...] }`.',
      };
    }

    candidates = rawArray.map((item) => normalizeJsonCandidate(item, options.defaults));
  } else {
    candidates = parseMarkdownToCandidates(cleaned, options.defaults);
    if (candidates.length === 0) {
      return {
        detectedFormat,
        rows: [],
        totalDetected: 0,
        parseError:
          "Không tìm thấy task nào. Trong Markdown, mỗi task cần bắt đầu bằng tiêu đề cấp 2 (`## Tên task`).",
      };
    }
  }

  const totalDetected = candidates.length;
  const rows = candidates.map((candidate, index) => validateCandidateRow(candidate, index + 1));

  const parseError =
    totalDetected > MAX_BULK_IMPORT_TASKS
      ? `Tối đa ${MAX_BULK_IMPORT_TASKS} tasks mỗi lần import (hiện có ${totalDetected} tasks). Hãy xóa bớt dòng hoặc chia thành nhiều lần.`
      : null;

  return {
    detectedFormat,
    rows,
    totalDetected,
    parseError,
  };
}

export function buildAiImportPrompt(
  format: DetectedImportFormat,
  defaultDeadlineYmd: string
): string {
  if (format === "json") {
    return [
      "Hãy phân rã tính năng sau thành danh sách công việc (tối đa 50 tasks) theo đúng định dạng JSON sau (chỉ trả về JSON thuần, không giải thích thêm):",
      "",
      "```json",
      "[",
      "  {",
      '    "title": "Tên task rõ ràng (3-200 ký tự)",',
      '    "description": "Mô tả chi tiết yêu cầu và tiêu chí hoàn thành",',
      '    "priority": "HIGH",',
      `    "deadline": "${defaultDeadlineYmd}",`,
      '    "estimateHours": 4,',
      '    "subtasks": ["Đầu việc con 1", "Đầu việc con 2"]',
      "  }",
      "]",
      "```",
      "",
      "Quy tắc:",
      "- priority chỉ nhận: LOW, MEDIUM, HIGH, CRITICAL.",
      "- deadline dùng định dạng YYYY-MM-DD.",
      "- estimateHours là số giờ dự kiến (0 - 10000).",
      "- subtasks tối đa 30 mục/task.",
      "",
      "Mô tả tính năng của tôi: [DÁN MÔ TẢ TÍNH NĂNG VÀO ĐÂY]",
    ].join("\n");
  }

  return [
    "Hãy phân rã tính năng sau thành danh sách công việc (tối đa 50 tasks) theo đúng định dạng Markdown sau (mỗi task bắt đầu bằng `## `):",
    "",
    "```markdown",
    `## [HIGH] Tên task rõ ràng | ${defaultDeadlineYmd} | 4h`,
    "Mô tả ngắn gọn yêu cầu và tiêu chí hoàn thành của task.",
    "- [ ] Đầu việc con 1",
    "- [ ] Đầu việc con 2",
    "",
    `## [MEDIUM] Tên task thứ 2 | ${defaultDeadlineYmd} | 2.5h`,
    "Mô tả task thứ 2.",
    "- [ ] Đầu việc con A",
    "```",
    "",
    "Quy tắc:",
    "- [PRIORITY] chỉ nhận: LOW, MEDIUM, HIGH, CRITICAL (có thể bỏ qua để dùng mặc định).",
    "- Deadline dùng YYYY-MM-DD, ước lượng dùng dạng `4h` hoặc `2.5h`.",
    "- Dòng `- [ ] ...` sẽ được tách thành subtasks (tối đa 30 mục/task).",
    "",
    "Mô tả tính năng của tôi: [DÁN MÔ TẢ TÍNH NĂNG VÀO ĐÂY]",
  ].join("\n");
}

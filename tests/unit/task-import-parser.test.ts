import { describe, expect, it } from "vitest";
import { TaskPriority } from "@prisma/client";
import {
  buildAiImportPrompt,
  bulkImportTasksSchema,
  MAX_BULK_IMPORT_TASKS,
  parseImportInput,
  stripMarkdownCodeFence,
} from "@/modules/tasks/task-import.parser";

const DEFAULTS = {
  deadlineYmd: "2026-12-25",
  priority: TaskPriority.MEDIUM,
};

describe("task-import.parser", () => {
  it("parses a valid JSON array and normalizes YYYY-MM-DD deadline to HCM end-of-day", () => {
    const input = JSON.stringify([
      {
        title: "Xây dựng API đăng nhập",
        description: "Hỗ trợ Auth.js v5 Credentials",
        priority: "high",
        deadline: "2026-12-20",
        estimateHours: 4.5,
        subtasks: ["Tạo schema Zod", "Viết unit test"],
      },
      {
        title: "Cập nhật giao diện Dashboard",
      },
    ]);

    const result = parseImportInput(input, { mode: "auto", defaults: DEFAULTS });

    expect(result.detectedFormat).toBe("json");
    expect(result.parseError).toBeNull();
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]?.isValid).toBe(true);
    expect(result.rows[0]?.payload).toEqual({
      title: "Xây dựng API đăng nhập",
      description: "Hỗ trợ Auth.js v5 Credentials",
      priority: TaskPriority.HIGH,
      deadline: new Date("2026-12-20T23:59:59.999+07:00").toISOString(),
      estimateHours: 4.5,
      subtasks: ["Tạo schema Zod", "Viết unit test"],
    });

    // Second item falls back to defaults
    expect(result.rows[1]?.isValid).toBe(true);
    expect(result.rows[1]?.payload?.priority).toBe(TaskPriority.MEDIUM);
    expect(result.rows[1]?.payload?.deadline).toBe(
      new Date("2026-12-25T23:59:59.999+07:00").toISOString()
    );
  });

  it("supports wrapped { tasks: [...] } JSON and strips AI markdown code fences", () => {
    const fenced = [
      "```json",
      JSON.stringify({
        tasks: [
          {
            title: "Task bọc trong object",
            priority: "CRITICAL",
            deadline: "2026-12-22",
          },
        ],
      }),
      "```",
    ].join("\n");

    expect(stripMarkdownCodeFence(fenced).startsWith("{")).toBe(true);

    const result = parseImportInput(fenced, { mode: "auto", defaults: DEFAULTS });
    expect(result.detectedFormat).toBe("json");
    expect(result.parseError).toBeNull();
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.isValid).toBe(true);
    expect(result.rows[0]?.payload?.priority).toBe(TaskPriority.CRITICAL);
  });

  it("returns parseError on invalid JSON syntax", () => {
    const result = parseImportInput('[{ "title": "Lỗi thiếu ngoặc" ', {
      mode: "json",
      defaults: DEFAULTS,
    });

    expect(result.parseError).toBeTruthy();
    expect(result.rows).toHaveLength(0);
  });

  it("reports parseError when JSON exceeds 50 tasks", () => {
    const manyTasks = Array.from({ length: MAX_BULK_IMPORT_TASKS + 1 }, (_, index) => ({
      title: `Task số ${index + 1}`,
      deadline: "2026-12-25",
    }));

    const result = parseImportInput(JSON.stringify(manyTasks), {
      mode: "json",
      defaults: DEFAULTS,
    });

    expect(result.totalDetected).toBe(51);
    expect(result.parseError).toContain("50");

    const schemaResult = bulkImportTasksSchema.safeParse({ tasks: manyTasks });
    expect(schemaResult.success).toBe(false);
  });

  it("marks invalid rows (short title, invalid calendar date, negative estimate, >30 subtasks)", () => {
    const input = JSON.stringify([
      {
        title: "AB",
        deadline: "2026-02-31",
        estimateHours: -2,
        subtasks: Array.from({ length: 31 }, (_, i) => `Subtask ${i + 1}`),
      },
    ]);

    const result = parseImportInput(input, { mode: "json", defaults: DEFAULTS });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.isValid).toBe(false);
    expect(result.rows[0]?.errors.length).toBeGreaterThanOrEqual(4);
  });

  it("parses Markdown with full header, checkboxes, ### subheadings, and regular bullets", () => {
    const md = [
      "# Kế hoạch Sprint 6 (dòng này sẽ bị bỏ qua)",
      "",
      "## [HIGH] Thiết kế trang Import | 2026-12-21 | 3.5h",
      "### Yêu cầu chính",
      "Cho phép dán JSON hoặc Markdown.",
      "- Hỗ trợ kéo thả hoặc chọn file",
      "- Hiển thị bảng xem trước",
      "- [ ] Tạo parser dùng chung",
      "- [x] Viết test cho parser",
      "",
      "## Viết tài liệu hướng dẫn",
      "Chỉ ghi mô tả, không ghi priority hay deadline.",
    ].join("\n");

    const result = parseImportInput(md, { mode: "auto", defaults: DEFAULTS });

    expect(result.detectedFormat).toBe("markdown");
    expect(result.parseError).toBeNull();
    expect(result.rows).toHaveLength(2);

    const first = result.rows[0];
    expect(first?.isValid).toBe(true);
    expect(first?.payload).toEqual({
      title: "Thiết kế trang Import",
      priority: TaskPriority.HIGH,
      deadline: new Date("2026-12-21T23:59:59.999+07:00").toISOString(),
      estimateHours: 3.5,
      description: [
        "### Yêu cầu chính",
        "Cho phép dán JSON hoặc Markdown.",
        "- Hỗ trợ kéo thả hoặc chọn file",
        "- Hiển thị bảng xem trước",
      ].join("\n"),
      subtasks: ["Tạo parser dùng chung", "Viết test cho parser"],
    });

    const second = result.rows[1];
    expect(second?.isValid).toBe(true);
    expect(second?.payload).toEqual({
      title: "Viết tài liệu hướng dẫn",
      priority: TaskPriority.MEDIUM,
      deadline: new Date("2026-12-25T23:59:59.999+07:00").toISOString(),
      estimateHours: null,
      description: "Chỉ ghi mô tả, không ghi priority hay deadline.",
      subtasks: [],
    });
  });

  it("builds non-empty AI prompts for both json and markdown", () => {
    expect(buildAiImportPrompt("json", "2026-12-25")).toContain("2026-12-25");
    expect(buildAiImportPrompt("markdown", "2026-12-25")).toContain("## [HIGH]");
  });
});

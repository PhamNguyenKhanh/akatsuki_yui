import { describe, expect, it } from "vitest";
import {
  cleanSubtaskLine,
  createTaskSubtasksBatchSchema,
  MAX_SUBTASK_BATCH_SIZE,
  parseBulkSubtaskLines,
  reorderTaskSubtasksSchema,
} from "@/modules/tasks/task-subtask.schema";

describe("task-subtask.schema — bulk paste parser & schemas", () => {
  it("strips Zalo, Notion, and Markdown bullets, numbering, and checkboxes", () => {
    expect(cleanSubtaskLine("- Viết API login")).toBe("Viết API login");
    expect(cleanSubtaskLine("* [ ] Kiểm tra mobile")).toBe("Kiểm tra mobile");
    expect(cleanSubtaskLine("1. [x] Chạy migration")).toBe("Chạy migration");
    expect(cleanSubtaskLine("2) • ✅ Review PR")).toBe("Review PR");
    expect(cleanSubtaskLine("☐   Tạo seed dữ liệu  ")).toBe("Tạo seed dữ liệu");
    expect(cleanSubtaskLine("   -   ")).toBe("");
  });

  it("splits multiline pasted lists, drops empty lines, and caps at MAX_SUBTASK_BATCH_SIZE", () => {
    const sample = [
      "- [ ] Thiết kế schema",
      "",
      "2. Tạo service batch",
      "• Thêm thanh tiến độ Kanban",
      "   ",
      "✅ Viết unit test",
    ].join("\n");

    const parsed = parseBulkSubtaskLines(sample);
    expect(parsed.totalDetected).toBe(4);
    expect(parsed.truncatedCount).toBe(0);
    expect(parsed.items).toEqual([
      "Thiết kế schema",
      "Tạo service batch",
      "Thêm thanh tiến độ Kanban",
      "Viết unit test",
    ]);

    const hugeList = Array.from({ length: 35 }, (_, i) => `- Task #${i + 1}`).join("\n");
    const capped = parseBulkSubtaskLines(hugeList);
    expect(capped.totalDetected).toBe(35);
    expect(capped.items).toHaveLength(MAX_SUBTASK_BATCH_SIZE);
    expect(capped.truncatedCount).toBe(5);
  });

  it("validates batch creation and reorder schemas strictly", () => {
    expect(createTaskSubtasksBatchSchema.safeParse({ titles: ["A", "B"] }).success).toBe(true);
    expect(createTaskSubtasksBatchSchema.safeParse({ titles: [] }).success).toBe(false);
    expect(
      createTaskSubtasksBatchSchema.safeParse({
        titles: Array.from({ length: 31 }, (_, i) => `Item ${i}`),
      }).success
    ).toBe(false);

    const id1 = "11111111-1111-4111-8111-111111111111";
    const id2 = "22222222-2222-4222-8222-222222222222";
    expect(reorderTaskSubtasksSchema.safeParse({ orderedSubtaskIds: [id1, id2] }).success).toBe(
      true
    );
    expect(reorderTaskSubtasksSchema.safeParse({ orderedSubtaskIds: [id1, id1] }).success).toBe(
      false
    );
  });
});

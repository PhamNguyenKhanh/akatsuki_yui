import { describe, expect, it } from "vitest";
import {
  formatHcmDateTimeVi,
  formatHcmYmd,
  parseHcmEndDateInput,
  parseHcmStartDateInput,
} from "@/lib/timezone";
import { createProjectSchema, updateProjectSchema } from "@/modules/projects/project.schema";
import { createTaskSchema, updateTaskSchema } from "@/modules/tasks/task.schema";

describe("Vietnam (Asia/Ho_Chi_Minh) Date & Deadline Normalization", () => {
  it("normalizes YYYY-MM-DD start/end inputs to 00:00:00.000+07:00 and 23:59:59.999+07:00", () => {
    const start = parseHcmStartDateInput("2026-12-13") as Date;
    const end = parseHcmEndDateInput("2026-12-13") as Date;

    expect(start.toISOString()).toBe("2026-12-12T17:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-13T16:59:59.999Z");
    expect(formatHcmYmd(start)).toBe("2026-12-13");
    expect(formatHcmYmd(end)).toBe("2026-12-13");
    expect(formatHcmDateTimeVi(end)).toContain("13/12/2026");
    expect(formatHcmDateTimeVi(end)).toContain("23:59");
  });

  it("preserves explicit ISO timestamps with time/offset unchanged", () => {
    const explicitIso = "2026-12-13T15:30:00.000+07:00";
    expect(parseHcmStartDateInput(explicitIso)).toBe(explicitIso);
    expect(parseHcmEndDateInput(explicitIso)).toBe(explicitIso);
  });

  it("applies Vietnam start-of-day and end-of-day in Task schemas", () => {
    const created = createTaskSchema.parse({
      title: "Kiểm thử deadline giờ VN",
      startDate: "2026-12-13",
      deadline: "2026-12-13",
    });

    expect(created.startDate?.toISOString()).toBe("2026-12-12T17:00:00.000Z");
    expect(created.deadline.toISOString()).toBe("2026-12-13T16:59:59.999Z");

    const updated = updateTaskSchema.parse({
      deadline: "2026-12-20",
    });
    expect(updated.deadline?.toISOString()).toBe("2026-12-20T16:59:59.999Z");
  });

  it("applies Vietnam start-of-day and end-of-day in Project schemas", () => {
    const created = createProjectSchema.parse({
      name: "Akatsuki Yui VN Time",
      startDate: "2026-12-01",
      endDate: "2026-12-13",
    });

    expect(created.startDate.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(created.endDate.toISOString()).toBe("2026-12-13T16:59:59.999Z");

    const updated = updateProjectSchema.parse({
      startDate: "2026-12-02",
      endDate: "2026-12-15",
    });
    expect(updated.startDate?.toISOString()).toBe("2026-12-01T17:00:00.000Z");
    expect(updated.endDate?.toISOString()).toBe("2026-12-15T16:59:59.999Z");
  });
});

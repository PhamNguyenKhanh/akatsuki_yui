import { describe, expect, it } from "vitest";
import { formatSprintWrappedZaloSummary } from "@/lib/zalo-summary";

describe("formatSprintWrappedZaloSummary", () => {
  it("formats finalized Sprint Wrapped with DEC-048 estimate coverage and unlocked badges", () => {
    const output = formatSprintWrappedZaloSummary({
      projectName: "Akatsuki Yui",
      sprintName: "Sprint 8",
      dateRangeText: "01/12/2026 → 14/12/2026",
      isFinalized: true,
      completedTasksCount: 12,
      totalTasksCount: 14,
      completionRatePercent: 86,
      completedEstimateHours: 34.5,
      tasksWithEstimateCount: 11,
      totalSubtasksCompleted: 20,
      kudosCount: 6,
      unlockedBadges: [
        {
          emoji: "🦉",
          name: "Cú đêm chính hiệu",
          winnerNames: ["Khánh", "Minh"],
          metricSummary: "3 hoạt động khung 00:00–05:00",
        },
      ],
      sprintUrl: "https://example.com/projects/p1/sprints/s1",
    });

    expect(output).toContain("🏆 [BẢNG VÀNG SPRINT WRAPPED] Sprint 8");
    expect(output).toContain("12/14 (86%)");
    expect(output).toContain("34.5h (theo estimate kế hoạch trên 11/14 task)");
    expect(output).toContain("🦉 Cú đêm chính hiệu: Khánh, Minh (3 hoạt động khung 00:00–05:00)");
    expect(output).toContain("💛 6 lời cảm ơn Kudos");
    expect(output).toContain("https://example.com/projects/p1/sprints/s1");
  });

  it("labels preview mode clearly when sprint is not yet finalized", () => {
    const output = formatSprintWrappedZaloSummary({
      projectName: "Akatsuki Yui",
      sprintName: "Sprint 9",
      dateRangeText: "15/12/2026 → 28/12/2026",
      isFinalized: false,
      completedTasksCount: 3,
      totalTasksCount: 10,
      completionRatePercent: 30,
      completedEstimateHours: 8,
      tasksWithEstimateCount: 5,
      totalSubtasksCompleted: 0,
      kudosCount: 0,
      unlockedBadges: [],
    });

    expect(output).toContain("✨ [SPRINT WRAPPED — XEM TRƯỚC] Sprint 9");
    expect(output).not.toContain("GÓC VINH DANH HUY HIỆU VUI");
  });
});

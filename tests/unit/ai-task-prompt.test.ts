import { describe, expect, it } from "vitest";
import { ReviewDecision, TaskPriority, TaskStatus } from "@prisma/client";
import { formatTaskAiPrompt } from "@/lib/ai-task-prompt";

describe("formatTaskAiPrompt", () => {
  it("formats full task context cleanly in Vietnamese Markdown without leaking emails", () => {
    const prompt = formatTaskAiPrompt({
      code: "#a1b2c3d4",
      title: "Xây dựng nút Copy cho AI",
      projectName: "Akatsuki Yui",
      sprintName: "Sprint 6",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      startDateText: "20/12/2026",
      deadlineText: "28/12/2026",
      isOverdue: false,
      estimateHours: 3.5,
      assigneeNames: ["Nguyễn Văn A", "Trần Thị B"],
      description: "Thêm nút copy ngữ cảnh chuẩn Markdown cho coding agent.",
      subtasks: [
        { title: "Viết hàm format Markdown", isCompleted: true },
        { title: "Gắn nút trên TaskDetailPanel", isCompleted: false },
      ],
      dependencies: [
        { code: "#11112222", title: "Chuẩn hóa TaskDetailDTO", status: TaskStatus.DONE },
        { code: "#33334444", title: "Cập nhật CopyZaloButton", status: TaskStatus.IN_PROGRESS },
      ],
      dependents: [{ code: "#55556666", title: "Test E2E Task Detail", status: TaskStatus.TODO }],
      referenceLinks: ["https://example.com/spec"],
      progressNotes: "Đã xong formatter.",
      latestReview: {
        decision: ReviewDecision.REJECTED,
        reason: "Thiếu phần hiển thị lý do Reject.",
        reviewerName: "Leader Minh",
        reviewedAtText: "27/12/2026 15:00",
      },
      comments: [
        { authorName: "An", content: "Bình luận 1" },
        { authorName: "Bình", content: "Bình luận 2" },
        { authorName: "Chi", content: "Bình luận 3" },
        { authorName: "Dũng", content: "Bình luận 4" },
        { authorName: "Em", content: "Bình luận 5" },
        { authorName: "Phúc", content: "Bình luận 6" },
      ],
      taskUrl: "https://akatsuki-yui.vercel.app/projects/p1/tasks/t1",
    });

    expect(prompt).toContain("# Task #a1b2c3d4: Xây dựng nút Copy cho AI");
    expect(prompt).toContain('- **Phạm vi:** Sprint "Sprint 6"');
    expect(prompt).toContain("- **Ước lượng:** 3.5 giờ");
    expect(prompt).toContain("- **Người thực hiện:** Nguyễn Văn A, Trần Thị B");
    expect(prompt).toContain("## Đầu việc con (Subtasks: 1/2)");
    expect(prompt).toContain("- [x] Viết hàm format Markdown");
    expect(prompt).toContain("- [ ] Gắn nút trên TaskDetailPanel");
    expect(prompt).toContain("*(Đang chặn Approve)*");
    expect(prompt).toContain("## Liên kết tham khảo\n- https://example.com/spec");
    expect(prompt).toContain("## Ghi chú tiến độ hiện tại\nĐã xong formatter.");
    expect(prompt).toContain("## Phản hồi Review gần nhất (Bị từ chối)");
    expect(prompt).toContain("Thiếu phần hiển thị lý do Reject.");
    // Only latest 5 comments are included
    expect(prompt).not.toContain("Bình luận 1");
    expect(prompt).toContain("Bình luận 2");
    expect(prompt).toContain("Bình luận 6");
    expect(prompt).toContain("## Yêu cầu dành cho AI / Agent");
  });

  it("omits empty optional sections and ignores APPROVED latest review", () => {
    const prompt = formatTaskAiPrompt({
      code: "#99887766",
      title: "Task tối giản",
      projectName: "Akatsuki Yui",
      sprintName: null,
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      startDateText: "Chưa thiết lập",
      deadlineText: "30/12/2026",
      isOverdue: true,
      estimateHours: null,
      assigneeNames: [],
      description: "   ",
      subtasks: [],
      dependencies: [],
      dependents: [],
      referenceLinks: [],
      progressNotes: null,
      latestReview: {
        decision: ReviewDecision.APPROVED,
        reason: "OK",
        reviewerName: "Leader Minh",
      },
      comments: [],
    });

    expect(prompt).toContain("- **Phạm vi:** Product Backlog");
    expect(prompt).toContain("*(Đang quá hạn)*");
    expect(prompt).not.toContain("Ngày bắt đầu");
    expect(prompt).not.toContain("Ước lượng");
    expect(prompt).not.toContain("Người thực hiện");
    expect(prompt).not.toContain("## Mô tả");
    expect(prompt).not.toContain("## Đầu việc con");
    expect(prompt).not.toContain("## Phụ thuộc công việc");
    expect(prompt).not.toContain("## Liên kết tham khảo");
    expect(prompt).not.toContain("## Ghi chú tiến độ hiện tại");
    expect(prompt).not.toContain("## Phản hồi Review");
    expect(prompt).not.toContain("## Bình luận gần nhất");
    expect(prompt).toContain("## Yêu cầu dành cho AI / Agent");
  });
});

import { ReviewDecision, TaskPriority, TaskStatus } from "@prisma/client";

const STATUS_LABELS: Record<TaskStatus, string> = {
  [TaskStatus.TODO]: "To Do",
  [TaskStatus.IN_PROGRESS]: "In Progress",
  [TaskStatus.REVIEW]: "Review",
  [TaskStatus.DONE]: "Done",
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  [TaskPriority.LOW]: "Thấp (LOW)",
  [TaskPriority.MEDIUM]: "Trung bình (MEDIUM)",
  [TaskPriority.HIGH]: "Cao (HIGH)",
  [TaskPriority.CRITICAL]: "Khẩn cấp (CRITICAL)",
};

export interface TaskAiPromptInput {
  code: string;
  title: string;
  projectName: string;
  sprintName?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDateText?: string | null;
  deadlineText: string;
  isOverdue: boolean;
  estimateHours?: number | null;
  assigneeNames: string[];
  description?: string | null;
  subtasks?: Array<{
    title: string;
    isCompleted: boolean;
  }>;
  dependencies?: Array<{
    code: string;
    title: string;
    status: TaskStatus;
  }>;
  dependents?: Array<{
    code: string;
    title: string;
    status: TaskStatus;
  }>;
  referenceLinks?: string[];
  progressNotes?: string | null;
  latestReview?: {
    decision: ReviewDecision;
    reason: string;
    reviewerName: string;
    reviewedAtText?: string;
  } | null;
  comments?: Array<{
    authorName: string;
    content: string;
    createdAtText?: string;
  }>;
  taskUrl?: string;
}

const MAX_COMMENTS_IN_PROMPT = 5;

function trimOrNull(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function formatTaskAiPrompt(input: TaskAiPromptInput): string {
  const sections: string[] = [];

  // Header & Metadata
  const metaLines: string[] = [
    `# Task ${input.code}: ${input.title.trim()}`,
    "",
    "## Thông tin tổng quan",
    `- **Dự án:** ${input.projectName}`,
    `- **Phạm vi:** ${input.sprintName ? `Sprint "${input.sprintName}"` : "Product Backlog"}`,
    `- **Trạng thái:** ${STATUS_LABELS[input.status]}`,
    `- **Độ ưu tiên:** ${PRIORITY_LABELS[input.priority]}`,
  ];

  const startDate = trimOrNull(input.startDateText);
  if (startDate && startDate !== "Chưa thiết lập") {
    metaLines.push(`- **Ngày bắt đầu:** ${startDate}`);
  }

  metaLines.push(
    `- **Hạn chót:** ${input.deadlineText}${input.isOverdue ? " *(Đang quá hạn)*" : ""}`
  );

  if (typeof input.estimateHours === "number" && Number.isFinite(input.estimateHours)) {
    metaLines.push(`- **Ước lượng:** ${input.estimateHours} giờ`);
  }

  if (input.assigneeNames.length > 0) {
    metaLines.push(`- **Người thực hiện:** ${input.assigneeNames.join(", ")}`);
  }

  const taskUrl = trimOrNull(input.taskUrl);
  if (taskUrl) {
    metaLines.push(`- **Liên kết Task:** ${taskUrl}`);
  }

  sections.push(metaLines.join("\n"));

  // Description
  const description = trimOrNull(input.description);
  if (description) {
    sections.push(`## Mô tả\n${description}`);
  }

  // Subtasks
  const subtasks = input.subtasks ?? [];
  if (subtasks.length > 0) {
    const completedCount = subtasks.filter((item) => item.isCompleted).length;
    const subtaskLines = subtasks.map(
      (item) => `- [${item.isCompleted ? "x" : " "}] ${item.title.trim()}`
    );
    sections.push(
      `## Đầu việc con (Subtasks: ${completedCount}/${subtasks.length})\n${subtaskLines.join("\n")}`
    );
  }

  // Dependencies & Dependents
  const dependencies = input.dependencies ?? [];
  const dependents = input.dependents ?? [];
  if (dependencies.length > 0 || dependents.length > 0) {
    const depLines: string[] = ["## Phụ thuộc công việc"];
    if (dependencies.length > 0) {
      depLines.push("**Cần hoàn thành trước (Predecessors):**");
      for (const dep of dependencies) {
        const blockerNote = dep.status !== TaskStatus.DONE ? " *(Đang chặn Approve)*" : "";
        depLines.push(`- ${dep.code} · ${dep.title} [${STATUS_LABELS[dep.status]}]${blockerNote}`);
      }
    }
    if (dependents.length > 0) {
      if (dependencies.length > 0) depLines.push("");
      depLines.push("**Các Task đang chờ Task này (Dependents):**");
      for (const dep of dependents) {
        depLines.push(`- ${dep.code} · ${dep.title} [${STATUS_LABELS[dep.status]}]`);
      }
    }
    sections.push(depLines.join("\n"));
  }

  // Reference links
  const links = (input.referenceLinks ?? []).map((link) => link.trim()).filter(Boolean);
  if (links.length > 0) {
    sections.push(`## Liên kết tham khảo\n${links.map((link) => `- ${link}`).join("\n")}`);
  }

  // Progress notes
  const progressNotes = trimOrNull(input.progressNotes);
  if (progressNotes) {
    sections.push(`## Ghi chú tiến độ hiện tại\n${progressNotes}`);
  }

  // Latest rejected review feedback
  if (input.latestReview && input.latestReview.decision === ReviewDecision.REJECTED) {
    const reason = trimOrNull(input.latestReview.reason);
    if (reason) {
      const timeSuffix = input.latestReview.reviewedAtText
        ? ` (${input.latestReview.reviewedAtText})`
        : "";
      sections.push(
        [
          "## Phản hồi Review gần nhất (Bị từ chối)",
          `- **Người duyệt:** ${input.latestReview.reviewerName}${timeSuffix}`,
          `- **Lý do:** ${reason}`,
        ].join("\n")
      );
    }
  }

  // Latest 5 comments
  const validComments = (input.comments ?? [])
    .map((comment) => ({
      authorName: comment.authorName.trim(),
      content: comment.content.trim(),
      createdAtText: comment.createdAtText?.trim(),
    }))
    .filter((comment) => comment.content.length > 0);

  if (validComments.length > 0) {
    const recentComments = validComments.slice(-MAX_COMMENTS_IN_PROMPT);
    const commentLines = recentComments.map((comment) => {
      const timePart = comment.createdAtText ? ` (${comment.createdAtText})` : "";
      const indentedContent = comment.content.replace(/\r?\n/g, "\n  ");
      return `- **${comment.authorName}${timePart}:** ${indentedContent}`;
    });
    sections.push(`## Bình luận gần nhất\n${commentLines.join("\n")}`);
  }

  // Open instruction hint for AI / Agent
  sections.push(
    [
      "## Yêu cầu dành cho AI / Agent",
      "Hãy dựa trên toàn bộ ngữ cảnh Task ở trên để hỗ trợ tôi: [Phân tích yêu cầu / Bổ sung chi tiết & subtasks / Lập kế hoạch triển khai / Thực hiện Task này].",
    ].join("\n")
  );

  return sections.join("\n\n");
}

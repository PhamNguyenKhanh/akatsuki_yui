import { TaskStatus } from "@prisma/client";
import type {
  ExportAssigneeRecord,
  ExportDependencyRecord,
  ExportDocumentRecord,
  ExportReviewRecord,
  ExportReviewSubmissionRecord,
  ExportTaskCommentRecord,
  ExportTaskHistoryRecord,
  ExportUserRef,
  ExportableTaskStatus,
  ExportedTaskItem,
  TaskExportFormat,
  TaskReviewExportPayload,
} from "@/modules/tasks/task-review-export.schema";

export function buildTaskReviewExportFileName(
  status: ExportableTaskStatus,
  format: TaskExportFormat,
  exportedAt: Date
): string {
  const statusSlug =
    status === TaskStatus.TODO
      ? "todo"
      : status === TaskStatus.IN_PROGRESS
        ? "in-progress"
        : "in-review";
  const timestamp = exportedAt.toISOString().replace(/[:.]/g, "-");
  const ext = format === "markdown" ? "md" : "json";
  return `tasks-${statusSlug}-export-${timestamp}.${ext}`;
}

export function getTaskReviewExportMimeType(format: TaskExportFormat): string {
  return format === "markdown" ? "text/markdown; charset=utf-8" : "application/json; charset=utf-8";
}

export function serializeTaskReviewExportToJson(payload: TaskReviewExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

function formatUser(user: ExportUserRef | null): string {
  if (!user) return "None";
  return `${user.fullName} <${user.email}> (${user.id}, ${user.status})`;
}

function formatJsonInline(value: unknown): string {
  if (value === null || value === undefined) return "null";
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function pushCodeBlock(lines: string[], content: string, lang = ""): void {
  const fence = content.includes("```") ? "~~~~" : "```";
  lines.push(`${fence}${lang}`);
  lines.push(content);
  lines.push(fence);
}

function formatAssigneeLine(record: ExportAssigneeRecord): string {
  const removedPart = record.removedAt ? ` | removedAt: ${record.removedAt}` : "";
  return `- ${formatUser(record.user)} | assignedBy: ${formatUser(record.assignedBy)} | assignedAt: ${record.assignedAt}${removedPart}`;
}

function formatDependencyLine(record: ExportDependencyRecord): string {
  return `- ${record.relatedTaskCode} **${record.relatedTaskTitle}** (\`${record.relatedTaskId}\`) | status: \`${record.relatedTaskStatus}\` | priority: \`${record.relatedTaskPriority}\` | deadline: ${record.relatedTaskDeadline} | linkedBy: ${formatUser(record.createdBy)} at ${record.createdAt}`;
}

function formatReviewSubmissionLine(record: ExportReviewSubmissionRecord): string {
  const transition =
    record.fromStatus || record.toStatus
      ? ` (${record.fromStatus ?? "null"} -> ${record.toStatus ?? "null"})`
      : "";
  const reasonPart = record.reason ? ` | reason: ${record.reason}` : "";
  const metadataPart =
    record.metadata !== null && record.metadata !== undefined
      ? ` | metadata: \`${formatJsonInline(record.metadata)}\``
      : "";
  return `- [${record.submittedAt}] Submitted by ${formatUser(record.submittedBy)}${transition}${reasonPart}${metadataPart}`;
}

function formatReviewRecordBlock(lines: string[], record: ExportReviewRecord, index: number): void {
  lines.push(
    `  ${index + 1}. **Decision:** \`${record.decision}\` | **Reviewed At:** ${record.reviewedAt} | **Review ID:** \`${record.id}\``
  );
  lines.push(`     - **Reviewer:** ${formatUser(record.reviewer)}`);
  lines.push(`     - **Submitted By:** ${formatUser(record.submittedBy)}`);
  lines.push(`     - **Reason / Feedback:** ${record.reason}`);
}

function formatCommentBlock(
  lines: string[],
  comment: ExportTaskCommentRecord,
  index: number
): void {
  const mentions =
    comment.mentionedUserIds.length > 0 ? comment.mentionedUserIds.join(", ") : "None";
  lines.push(
    `- **Comment #${index + 1}** (\`${comment.id}\`) | Author: ${formatUser(comment.author)} | Created: ${comment.createdAt} | Updated: ${comment.updatedAt} | Mentions: ${mentions}`
  );
  pushCodeBlock(lines, comment.content);
}

function formatHistoryLine(entry: ExportTaskHistoryRecord): string {
  const transition =
    entry.fromStatus || entry.toStatus
      ? ` | status: ${entry.fromStatus ?? "null"} -> ${entry.toStatus ?? "null"}`
      : "";
  const reason = entry.reason ? ` | reason: ${entry.reason}` : "";
  const oldVal =
    entry.oldValue !== null && entry.oldValue !== undefined
      ? ` | oldValue: \`${formatJsonInline(entry.oldValue)}\``
      : "";
  const newVal =
    entry.newValue !== null && entry.newValue !== undefined
      ? ` | newValue: \`${formatJsonInline(entry.newValue)}\``
      : "";
  const meta =
    entry.metadata !== null && entry.metadata !== undefined
      ? ` | metadata: \`${formatJsonInline(entry.metadata)}\``
      : "";
  return `- [${entry.createdAt}] \`${entry.action}\` by ${formatUser(entry.actor)}${transition}${reason}${oldVal}${newVal}${meta}`;
}

function formatDocumentLine(doc: ExportDocumentRecord): string {
  const sprintPart = doc.sprintId ? ` | sprintId: \`${doc.sprintId}\`` : "";
  const descPart = doc.description ? ` | description: ${doc.description}` : "";
  const pinnedPart = doc.isPinned ? " | PINNED" : "";
  return `- \`${doc.id}\` **${doc.title}** [${doc.category}]${pinnedPart} — ${doc.url} (projectId: \`${doc.projectId}\`${sprintPart}, uploadedBy: ${formatUser(doc.uploadedBy)}, createdAt: ${doc.createdAt}${descPart})`;
}

function serializeTaskSection(
  lines: string[],
  item: ExportedTaskItem,
  index: number,
  docMap: Map<string, ExportDocumentRecord>
): void {
  const {
    taskInformation: info,
    context,
    assignment,
    schedule,
    progress,
    dependencies,
    references,
    review,
    result,
    comments,
    history,
  } = item;

  lines.push(`## ${index + 1}. ${info.code} — ${info.title}`);
  lines.push("");

  // Task Information
  lines.push("### Task Information");
  lines.push(`- **ID:** \`${info.id}\``);
  lines.push(`- **Code:** \`${info.code}\``);
  lines.push(`- **Title:** ${info.title}`);
  lines.push(`- **Status:** \`${info.status}\``);
  lines.push(`- **Priority:** \`${info.priority}\``);
  lines.push(`- **Created By:** ${formatUser(info.createdBy)}`);
  lines.push(`- **Created At:** ${info.createdAt}`);
  lines.push(`- **Updated At:** ${info.updatedAt}`);
  lines.push(`- **Completed At:** ${info.completedAt ?? "None"}`);
  lines.push("- **Description:**");
  if (info.description) {
    pushCodeBlock(lines, info.description);
  } else {
    lines.push("  None");
  }
  lines.push("");

  // Context
  lines.push("### Context");
  lines.push(
    `- **Project:** ${context.project.name} (\`${context.project.id}\`) | Status: \`${context.project.status}\` | Period: ${context.project.startDate} -> ${context.project.endDate}`
  );
  lines.push(`- **Project Leader:** ${formatUser(context.project.leader)}`);
  lines.push(`- **Project Instructor:** ${formatUser(context.project.instructor)}`);
  if (context.project.repositoryUrl) {
    lines.push(`- **Repository URL:** ${context.project.repositoryUrl}`);
  }
  if (context.project.technologies !== null && context.project.technologies !== undefined) {
    lines.push(`- **Technologies:** \`${formatJsonInline(context.project.technologies)}\``);
  }
  if (context.project.objectives) {
    lines.push(`- **Project Objectives:** ${context.project.objectives}`);
  }
  if (context.project.scope) {
    lines.push(`- **Project Scope:** ${context.project.scope}`);
  }
  if (context.sprint) {
    lines.push(
      `- **Sprint:** ${context.sprint.name} (\`${context.sprint.id}\`) | Status: \`${context.sprint.status}\` | Period: ${context.sprint.startDate} -> ${context.sprint.endDate}`
    );
    if (context.sprint.goal) {
      lines.push(`- **Sprint Goal:** ${context.sprint.goal}`);
    }
  } else {
    lines.push("- **Sprint:** None (Backlog)");
  }
  lines.push("");

  // Assignment
  lines.push("### Assignment");
  lines.push("- **Current Assignees:**");
  if (assignment.currentAssignees.length > 0) {
    for (const assignee of assignment.currentAssignees) {
      lines.push(`  ${formatAssigneeLine(assignee)}`);
    }
  } else {
    lines.push("  - None");
  }
  if (assignment.removedAssignees.length > 0) {
    lines.push("- **Removed Assignees (History):**");
    for (const assignee of assignment.removedAssignees) {
      lines.push(`  ${formatAssigneeLine(assignee)}`);
    }
  }
  lines.push("");

  // Schedule
  lines.push("### Schedule");
  lines.push(`- **Start Date:** ${schedule.startDate ?? "None"}`);
  lines.push(`- **Deadline:** ${schedule.deadline}`);
  lines.push(
    `- **Estimate (Hours):** ${schedule.estimateHours !== null ? String(schedule.estimateHours) : "None"}`
  );
  lines.push("");

  // Progress
  lines.push("### Progress");
  lines.push("- **Progress Notes:**");
  if (progress.progressNotes) {
    pushCodeBlock(lines, progress.progressNotes);
  } else {
    lines.push("  None");
  }
  lines.push(`- **Subtasks (${progress.subtasks.length}):**`);
  if (progress.subtasks.length > 0) {
    for (const subtask of progress.subtasks) {
      const check = subtask.isCompleted ? "x" : " ";
      lines.push(
        `  - [${check}] ${subtask.title} (\`${subtask.id}\`, order: ${subtask.sortOrder}, createdBy: ${formatUser(subtask.createdBy)})`
      );
    }
  } else {
    lines.push("  - None");
  }
  lines.push("");

  // Dependencies
  lines.push("### Dependencies");
  lines.push(`- **Depends On (${dependencies.dependsOn.length}):**`);
  if (dependencies.dependsOn.length > 0) {
    for (const dep of dependencies.dependsOn) {
      lines.push(`  ${formatDependencyLine(dep)}`);
    }
  } else {
    lines.push("  - None");
  }
  lines.push(`- **Depended By (${dependencies.dependedBy.length}):**`);
  if (dependencies.dependedBy.length > 0) {
    for (const dep of dependencies.dependedBy) {
      lines.push(`  ${formatDependencyLine(dep)}`);
    }
  } else {
    lines.push("  - None");
  }
  lines.push("");

  // References
  lines.push("### References");
  lines.push(`- **Reference Links (${references.referenceLinks.length}):**`);
  if (references.referenceLinks.length > 0) {
    for (const link of references.referenceLinks) {
      lines.push(`  - ${link}`);
    }
  } else {
    lines.push("  - None");
  }
  const linkedDocIds = Array.from(
    new Set([...references.sprintDocumentIds, ...references.projectDocumentIds])
  );
  lines.push(`- **Related Project/Sprint Documents (${linkedDocIds.length}):**`);
  if (linkedDocIds.length > 0) {
    for (const docId of linkedDocIds) {
      const doc = docMap.get(docId);
      if (doc) {
        lines.push(`  - [${doc.category}] ${doc.title} — ${doc.url} (\`${doc.id}\`)`);
      }
    }
  } else {
    lines.push("  - None");
  }
  lines.push("");

  // Review
  lines.push("### Review");
  if (review.latestSubmission) {
    lines.push(
      `- **Latest Submission:** ${review.latestSubmission.submittedAt} by ${formatUser(review.latestSubmission.submittedBy)}`
    );
  } else {
    lines.push("- **Latest Submission:** None");
  }
  lines.push(`- **Submission History (${review.submissions.length}):**`);
  if (review.submissions.length > 0) {
    for (const sub of review.submissions) {
      lines.push(`  ${formatReviewSubmissionLine(sub)}`);
    }
  } else {
    lines.push("  - None");
  }
  lines.push(`- **Review Records (${review.reviewEntries.length}):**`);
  if (review.reviewEntries.length > 0) {
    review.reviewEntries.forEach((entry, idx) => formatReviewRecordBlock(lines, entry, idx));
  } else {
    lines.push("  - None");
  }
  lines.push("");

  // Result
  lines.push("### Result");
  if (result.latestDecision) {
    lines.push(
      `- **Latest Review Decision:** \`${result.latestDecision.decision}\` at ${result.latestDecision.reviewedAt} by ${formatUser(result.latestDecision.reviewer)}`
    );
    lines.push(`- **Latest Review Feedback:** ${result.latestDecision.reason}`);
  } else {
    lines.push("- **Latest Review Decision:** None");
  }
  lines.push(`- **Total Review Decisions:** ${result.decisions.length}`);
  lines.push("");

  // Comments
  lines.push(`### Comments (${comments.length})`);
  if (comments.length > 0) {
    comments.forEach((comment, idx) => formatCommentBlock(lines, comment, idx));
  } else {
    lines.push("- None");
  }
  lines.push("");

  // History
  lines.push(`### History (${history.length})`);
  if (history.length > 0) {
    for (const entry of history) {
      lines.push(formatHistoryLine(entry));
    }
  } else {
    lines.push("- None");
  }
  lines.push("");
  lines.push("---");
  lines.push("");
}

export function serializeTaskReviewExportToMarkdown(payload: TaskReviewExportPayload): string {
  const lines: string[] = [];
  const { exportMetadata: meta } = payload;

  lines.push(`# Task Review Export — ${meta.targetStatus}`);
  lines.push("");
  lines.push("## Export Metadata");
  lines.push(`- **Schema Version:** ${meta.schemaVersion}`);
  lines.push(`- **Exported At:** ${meta.exportedAt}`);
  lines.push(
    `- **Exported By:** ${meta.exportedBy.fullName} <${meta.exportedBy.email}> (\`${meta.exportedBy.id}\`)`
  );
  lines.push(`- **Target Status:** \`${meta.targetStatus}\``);
  lines.push(`- **Project Filter:** ${meta.filters.projectId ?? "ALL"}`);
  lines.push(`- **Include Archived Projects:** ${meta.filters.includeArchived ? "Yes" : "No"}`);
  lines.push(`- **Total Tasks:** ${meta.totalTasks}`);
  lines.push(`- **Total Projects:** ${meta.totalProjects}`);
  lines.push(`- **Total Related Documents:** ${meta.totalRelatedDocuments}`);
  lines.push("");

  if (payload.relatedDocuments.length > 0) {
    lines.push("## Related Project & Sprint Documents");
    for (const doc of payload.relatedDocuments) {
      lines.push(formatDocumentLine(doc));
    }
    lines.push("");
  }

  const docMap = new Map<string, ExportDocumentRecord>(
    payload.relatedDocuments.map((doc) => [doc.id, doc])
  );

  if (payload.tasks.length === 0) {
    lines.push("## Tasks");
    lines.push("No tasks matched the selected status and filters.");
    lines.push("");
  } else {
    payload.tasks.forEach((task, index) => serializeTaskSection(lines, task, index, docMap));
  }

  return lines.join("\n");
}

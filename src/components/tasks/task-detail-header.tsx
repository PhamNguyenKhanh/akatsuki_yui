"use client";

import Link from "next/link";
import { TaskStatus } from "@prisma/client";
import { CheckCircle2, Pencil, Play, Send, Sparkles, Trash2, XCircle } from "lucide-react";
import { TaskKudosButton } from "@/components/gamification/task-kudos-button";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/shared/status-badge";
import { TaskNudgeButton } from "@/components/tasks/task-nudge-button";
import { TaskVisibilityButton } from "@/components/tasks/visibility-toggle-button";
import {
  formatTaskDateTimeVi,
  formatTaskDateVi,
} from "@/components/tasks/task-workflow-actions-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTaskAiPrompt } from "@/lib/ai-task-prompt";
import { formatTaskZaloSummary } from "@/lib/zalo-summary";
import type { KudosRecipientOptionDTO } from "@/modules/gamification/gamification.service";
import type { TaskCommentDTO } from "@/modules/tasks/task-comment.service";
import type { TaskSubtaskDTO } from "@/modules/tasks/task-subtask.service";
import type { TaskDetailDTO } from "@/modules/tasks/task.types";

interface TaskDetailHeaderProps {
  task: TaskDetailDTO;
  currentUserId: string;
  initialComments: TaskCommentDTO[];
  initialSubtasks: TaskSubtaskDTO[];
  kudosContext: {
    recipients: KudosRecipientOptionDTO[];
    sentTodayCount: number;
    dailyLimit: number;
  } | null;
  isAdmin?: boolean;
  isArchived: boolean;
  canStartWork: boolean;
  canTriggerSubmitReview: boolean;
  canTriggerReviewDecision: boolean;
  canEditLeaderMetadata: boolean;
  statusBusy: boolean;
  onStartWork: () => void;
  onOpenReviewModal: (mode: "submit" | "approve" | "reject") => void;
  onOpenDeleteDialog: () => void;
}

export function TaskDetailHeader({
  task,
  currentUserId,
  initialComments,
  initialSubtasks,
  kudosContext,
  isAdmin,
  isArchived,
  canStartWork,
  canTriggerSubmitReview,
  canTriggerReviewDecision,
  canEditLeaderMetadata,
  statusBusy,
  onStartWork,
  onOpenReviewModal,
  onOpenDeleteDialog,
}: TaskDetailHeaderProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {task.code}
            </Badge>
            <TaskStatusBadge status={task.status} />
            <TaskPriorityBadge priority={task.priority} />
            {task.sprint ? (
              <Link href={`/projects/${task.projectId}/sprints/${task.sprint.id}`}>
                <Badge
                  variant="outline"
                  className="border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                >
                  Sprint: {task.sprint.name}
                </Badge>
              </Link>
            ) : (
              <Link href={`/projects/${task.projectId}/backlog`}>
                <Badge
                  variant="outline"
                  className="border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                >
                  Product Backlog
                </Badge>
              </Link>
            )}
            {task.isHidden && (
              <Badge variant="outline" className="border-slate-400 bg-slate-100 text-slate-700">
                Đã ẩn
              </Badge>
            )}
            {!task.isHidden && task.sprint?.isHidden && (
              <Badge variant="outline" className="border-slate-400 bg-slate-100 text-slate-700">
                Đã ẩn (theo Sprint)
              </Badge>
            )}
            {task.isOverdue && (
              <Badge variant="outline" className="border-red-300 bg-red-50 text-red-800">
                Quá hạn
              </Badge>
            )}
            {task.blockedByCount > 0 && task.status !== TaskStatus.DONE && (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800">
                Đang chờ {task.blockedByCount} Task tiền điều kiện
              </Badge>
            )}
          </div>
          <CardTitle className="text-xl text-slate-900">{task.title}</CardTitle>
          <CardDescription>
            Thuộc Project{" "}
            <Link
              href={`/projects/${task.projectId}`}
              className="font-medium text-foreground underline"
            >
              {task.project.name}
            </Link>{" "}
            · Tạo bởi {task.createdBy.fullName}
          </CardDescription>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && !isArchived && (
            <TaskVisibilityButton
              taskId={task.id}
              taskTitle={task.title}
              taskStatus={task.status}
              isHidden={Boolean(task.isHidden)}
            />
          )}
          {!isArchived &&
            !task.isHidden &&
            (task.status === TaskStatus.IN_PROGRESS || task.status === TaskStatus.REVIEW) && (
              <TaskNudgeButton taskId={task.id} status={task.status} size="sm" />
            )}
          {kudosContext && !isArchived ? (
            <TaskKudosButton
              projectId={task.projectId}
              taskId={task.id}
              taskTitle={`${task.code} — ${task.title}`}
              recipients={kudosContext.recipients}
              defaultRecipientId={task.assignees.find((a) => a.userId !== currentUserId)?.userId}
              sentTodayCount={kudosContext.sentTodayCount}
              dailyLimit={kudosContext.dailyLimit}
            />
          ) : null}
          <CopyZaloButton
            getText={() =>
              formatTaskZaloSummary({
                code: task.code,
                title: task.title,
                projectName: task.project.name,
                sprintName: task.sprint?.name ?? null,
                status: task.status,
                priority: task.priority,
                deadlineText: formatTaskDateVi(task.deadline),
                isOverdue: task.isOverdue,
                blockedByCount: task.blockedByCount,
                assigneeNames: task.assignees.map((a) => a.user.fullName),
                progressNotes: task.progressNotes,
                referenceLinks: task.referenceLinks,
                taskUrl:
                  typeof window !== "undefined"
                    ? `${window.location.origin}/projects/${task.projectId}/tasks/${task.id}`
                    : undefined,
              })
            }
            successMessage={`Đã copy tóm tắt ${task.code} chuẩn Zalo.`}
          />
          <CopyZaloButton
            label="Copy cho AI"
            title="Sao chép đầy đủ ngữ cảnh Task chuẩn Markdown để gửi cho AI / Agent"
            icon={<Sparkles className="h-4 w-4" />}
            getText={() =>
              formatTaskAiPrompt({
                code: task.code,
                title: task.title,
                projectName: task.project.name,
                sprintName: task.sprint?.name ?? null,
                status: task.status,
                priority: task.priority,
                startDateText: task.startDate ? formatTaskDateVi(task.startDate) : null,
                deadlineText: formatTaskDateVi(task.deadline),
                isOverdue: task.isOverdue,
                estimateHours: task.estimateHours,
                assigneeNames: task.assignees.map((a) => a.user.fullName),
                description: task.description,
                subtasks: initialSubtasks.map((item) => ({
                  title: item.title,
                  isCompleted: item.isCompleted,
                })),
                dependencies: task.dependencies.map((dep) => ({
                  code: dep.dependsOnTask.code,
                  title: dep.dependsOnTask.title,
                  status: dep.dependsOnTask.status,
                })),
                dependents: task.dependents.map((dep) => ({
                  code: dep.task.code,
                  title: dep.task.title,
                  status: dep.task.status,
                })),
                referenceLinks: task.referenceLinks,
                progressNotes: task.progressNotes,
                latestReview: task.reviews[0]
                  ? {
                      decision: task.reviews[0].decision,
                      reason: task.reviews[0].reason,
                      reviewerName: task.reviews[0].reviewer.fullName,
                      reviewedAtText: formatTaskDateTimeVi(task.reviews[0].reviewedAt),
                    }
                  : null,
                comments: initialComments.map((comment) => ({
                  authorName: comment.author.fullName,
                  content: comment.content,
                  createdAtText: formatTaskDateTimeVi(comment.createdAt),
                })),
                taskUrl:
                  typeof window !== "undefined"
                    ? `${window.location.origin}/projects/${task.projectId}/tasks/${task.id}`
                    : undefined,
              })
            }
            successMessage={`Đã sao chép ngữ cảnh ${task.code} cho AI.`}
          />
          {canStartWork && (
            <Button type="button" size="sm" disabled={statusBusy} onClick={onStartWork}>
              <Play className="h-4 w-4" />
              <span>{statusBusy ? "Đang chuyển..." : "Bắt đầu thực hiện"}</span>
            </Button>
          )}
          {canTriggerSubmitReview && (
            <Button type="button" size="sm" onClick={() => onOpenReviewModal("submit")}>
              <Send className="h-4 w-4" />
              <span>Gửi Review</span>
            </Button>
          )}
          {canTriggerReviewDecision && (
            <>
              <Button type="button" size="sm" onClick={() => onOpenReviewModal("approve")}>
                <CheckCircle2 className="h-4 w-4" />
                <span>Duyệt (Approve)</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => onOpenReviewModal("reject")}
              >
                <XCircle className="h-4 w-4" />
                <span>Từ chối (Reject)</span>
              </Button>
            </>
          )}
          {canEditLeaderMetadata && (
            <>
              <Button asChild size="sm" variant="outline">
                <Link href={`/projects/${task.projectId}/tasks/${task.id}/edit`}>
                  <Pencil className="h-4 w-4" />
                  <span>Chỉnh sửa</span>
                </Link>
              </Button>
              <Button type="button" size="sm" variant="destructive" onClick={onOpenDeleteDialog}>
                <Trash2 className="h-4 w-4" />
                <span>Xóa Task</span>
              </Button>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-4 rounded-lg border border-border bg-muted/20 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Ngày bắt đầu</p>
            <p className="font-medium text-slate-900">{formatTaskDateVi(task.startDate)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Deadline</p>
            <p
              className={
                task.isOverdue ? "font-semibold text-red-700" : "font-medium text-slate-900"
              }
            >
              {formatTaskDateTimeVi(task.deadline)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Ước lượng giờ</p>
            <p className="font-medium text-slate-900">
              {task.estimateHours !== null ? `${task.estimateHours} giờ` : "Chưa ước lượng"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Hoàn thành lúc</p>
            <p className="font-medium text-slate-900">
              {task.completedAt ? formatTaskDateTimeVi(task.completedAt) : "Chưa DONE"}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900">Mô tả công việc</h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {task.description ?? "Chưa có mô tả chi tiết."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

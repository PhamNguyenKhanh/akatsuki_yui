"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProjectStatus, TaskStatus } from "@prisma/client";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { TaskAssigneesCard } from "@/components/tasks/task-assignees-card";
import { TaskCommentsPanel } from "@/components/tasks/task-comments-panel";
import { TaskDependenciesCard } from "@/components/tasks/task-dependencies-card";
import { TaskDetailHeader } from "@/components/tasks/task-detail-header";
import { TaskHistoryTimeline } from "@/components/tasks/task-history-timeline";
import type { TaskAssignableMemberOption } from "@/components/tasks/task-list-client";
import { TaskReviewDialogs } from "@/components/tasks/task-review-dialogs";
import type { TaskReviewModalMode } from "@/components/tasks/task-review-modal";
import { TaskSubtasksCard } from "@/components/tasks/task-subtasks-card";
import { TaskWorkflowActionsCard } from "@/components/tasks/task-workflow-actions-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { KudosRecipientOptionDTO } from "@/modules/gamification/gamification.service";
import {
  deleteTaskAction,
  updateTaskAction,
  updateTaskStatusAction,
} from "@/modules/tasks/task.actions";
import type {
  TaskCommentDTO,
  TaskMentionableMemberDTO,
} from "@/modules/tasks/task-comment.service";
import type { TaskSubtaskDTO } from "@/modules/tasks/task-subtask.service";
import type {
  ProjectTaskOptionDTO,
  TaskDetailDTO,
  TaskHistoryItemDTO,
} from "@/modules/tasks/task.types";

interface TaskDetailPanelProps {
  task: TaskDetailDTO;
  currentUserId: string;
  assignableMembers: TaskAssignableMemberOption[];
  mentionableMembers: TaskMentionableMemberDTO[];
  initialComments: TaskCommentDTO[];
  initialSubtasks: TaskSubtaskDTO[];
  candidateTasks: ProjectTaskOptionDTO[];
  initialHistory: {
    items: TaskHistoryItemDTO[];
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  } | null;
  kudosContext?: {
    recipients: KudosRecipientOptionDTO[];
    sentTodayCount: number;
    dailyLimit: number;
  } | null;
  capabilities: {
    isAdmin?: boolean;
    isLeaderOrAdmin: boolean;
    isReviewerOrLeaderOrAdmin?: boolean;
    isAssignedMember: boolean;
    isInstructorOnly: boolean;
    canUpdateTask: boolean;
    canAssignTask: boolean;
    canSubmitReview: boolean;
    canReviewTask: boolean;
    canReadHistory: boolean;
  };
}

export function TaskDetailPanel({
  task,
  currentUserId,
  assignableMembers,
  mentionableMembers,
  initialComments,
  initialSubtasks,
  candidateTasks,
  initialHistory,
  kudosContext = null,
  capabilities,
}: TaskDetailPanelProps) {
  const router = useRouter();
  const [modalState, setModalState] = React.useState<{
    open: boolean;
    mode: TaskReviewModalMode;
  }>({ open: false, mode: "submit" });
  const [statusBusy, setStatusBusy] = React.useState(false);

  const [progressNotes, setProgressNotes] = React.useState(task.progressNotes ?? "");
  const [referenceLinksText, setReferenceLinksText] = React.useState(
    task.referenceLinks.join("\n")
  );
  const [progressBusy, setProgressBusy] = React.useState(false);
  const [progressError, setProgressError] = React.useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteBusy, setDeleteBusy] = React.useState(false);

  const isArchived = task.project.status === ProjectStatus.ARCHIVED;
  const isCompletedTask = task.status === TaskStatus.DONE;
  const isReadOnlyTask = isArchived || isCompletedTask;
  const isActorEligibleForWork = capabilities.isLeaderOrAdmin || capabilities.isAssignedMember;

  const canStartWork =
    !isReadOnlyTask &&
    task.status === TaskStatus.TODO &&
    capabilities.canUpdateTask &&
    isActorEligibleForWork;

  const canTriggerSubmitReview =
    !isReadOnlyTask &&
    task.status === TaskStatus.IN_PROGRESS &&
    capabilities.canSubmitReview &&
    isActorEligibleForWork;

  const canTriggerReviewDecision =
    !isReadOnlyTask &&
    task.status === TaskStatus.REVIEW &&
    capabilities.canReviewTask &&
    (capabilities.isReviewerOrLeaderOrAdmin ?? capabilities.isLeaderOrAdmin);

  const canEditProgress = !isReadOnlyTask && capabilities.canUpdateTask && isActorEligibleForWork;

  const canEditLeaderMetadata =
    !isReadOnlyTask && capabilities.canUpdateTask && capabilities.isLeaderOrAdmin;

  const canManageAssignees =
    !isReadOnlyTask && capabilities.canAssignTask && capabilities.isLeaderOrAdmin;

  async function handleStartWork() {
    setStatusBusy(true);
    try {
      const result = await updateTaskStatusAction(task.id, TaskStatus.IN_PROGRESS);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(`Đã chuyển ${task.code} sang IN_PROGRESS.`);
      router.refresh();
    } catch {
      toast.error("Không thể cập nhật trạng thái Task. Vui lòng thử lại.");
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleSaveProgress(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProgressError(null);

    const referenceLinks = referenceLinksText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    setProgressBusy(true);
    try {
      const result = await updateTaskAction(task.id, {
        progressNotes: progressNotes.trim() ? progressNotes : null,
        referenceLinks,
        expectedUpdatedAt:
          typeof task.updatedAt === "string" ? task.updatedAt : task.updatedAt.toISOString(),
      });

      if (!result.ok) {
        setProgressError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success("Đã lưu ghi chú tiến độ và liên kết tham chiếu.");
      router.refresh();
    } catch {
      const message = "Không thể lưu tiến độ Task. Vui lòng thử lại.";
      setProgressError(message);
      toast.error(message);
    } finally {
      setProgressBusy(false);
    }
  }

  async function handleConfirmDeleteTask() {
    setDeleteBusy(true);
    try {
      const result = await deleteTaskAction(task.id);

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setDeleteDialogOpen(false);
      toast.success(`Đã xóa Task ${result.data.code}.`);
      router.push(`/projects/${result.data.projectId}/tasks`);
    } catch {
      toast.error("Không thể xóa Task. Vui lòng thử lại.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {isArchived && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Project đã ở trạng thái ARCHIVED</AlertTitle>
          <AlertDescription>Toàn bộ thông tin Task chỉ được phép xem (read-only).</AlertDescription>
        </Alert>
      )}

      {!isArchived && isCompletedTask && (
        <Alert>
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Task đã hoàn thành (DONE) — Chỉ xem (Read-Only)</AlertTitle>
          <AlertDescription>
            Task đã được duyệt hoàn thành và bị khóa chỉnh sửa hoàn toàn. Các tài liệu bổ sung sau
            nghiệm thu được quản lý trong module Documents.
          </AlertDescription>
        </Alert>
      )}

      {!isArchived && capabilities.isInstructorOnly && (
        <Alert>
          <AlertTitle>Chế độ chỉ xem dành cho Giảng viên (Instructor)</AlertTitle>
          <AlertDescription>
            Instructor có thể theo dõi chi tiết và nhật ký thay đổi của Task nhưng không thực hiện
            thao tác chỉnh sửa hay review.
          </AlertDescription>
        </Alert>
      )}

      <TaskDetailHeader
        task={task}
        currentUserId={currentUserId}
        initialComments={initialComments}
        initialSubtasks={initialSubtasks}
        kudosContext={kudosContext}
        isAdmin={capabilities.isAdmin}
        isArchived={isArchived}
        canStartWork={canStartWork}
        canTriggerSubmitReview={canTriggerSubmitReview}
        canTriggerReviewDecision={canTriggerReviewDecision}
        canEditLeaderMetadata={canEditLeaderMetadata}
        statusBusy={statusBusy}
        onStartWork={handleStartWork}
        onOpenReviewModal={(mode) => setModalState({ open: true, mode })}
        onOpenDeleteDialog={() => setDeleteDialogOpen(true)}
      />

      <TaskSubtasksCard
        projectId={task.projectId}
        taskId={task.id}
        initialSubtasks={initialSubtasks}
        canEdit={canEditProgress}
      />

      <TaskWorkflowActionsCard
        referenceLinks={task.referenceLinks}
        progressNotes={task.progressNotes}
        progressNotesInput={progressNotes}
        referenceLinksText={referenceLinksText}
        canEditProgress={canEditProgress}
        progressBusy={progressBusy}
        progressError={progressError}
        onProgressNotesChange={setProgressNotes}
        onReferenceLinksTextChange={setReferenceLinksText}
        onSubmitProgress={handleSaveProgress}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <TaskAssigneesCard
          projectId={task.projectId}
          taskId={task.id}
          assignees={task.assignees}
          assignableMembers={assignableMembers}
          canManageAssignees={canManageAssignees}
          isArchived={isReadOnlyTask}
        />

        <TaskDependenciesCard
          projectId={task.projectId}
          taskId={task.id}
          dependencies={task.dependencies}
          dependents={task.dependents}
          candidateTasks={candidateTasks}
          canManageDependencies={canEditLeaderMetadata}
          isArchived={isReadOnlyTask}
        />
      </div>

      <TaskCommentsPanel
        projectId={task.projectId}
        taskId={task.id}
        currentUserId={currentUserId}
        isLeaderOrAdmin={capabilities.isLeaderOrAdmin}
        isArchived={isArchived}
        initialComments={initialComments}
        mentionableMembers={mentionableMembers}
      />

      <TaskHistoryTimeline
        key={`${task.id}-${String(task.updatedAt)}`}
        taskId={task.id}
        canReadHistory={capabilities.canReadHistory}
        reviews={task.reviews}
        initialHistory={initialHistory}
      />

      <TaskReviewDialogs
        task={task}
        reviewModalOpen={modalState.open}
        reviewModalMode={modalState.mode}
        onReviewModalOpenChange={(open) => setModalState((prev) => ({ ...prev, open }))}
        deleteDialogOpen={deleteDialogOpen}
        deleteBusy={deleteBusy}
        onDeleteDialogOpenChange={setDeleteDialogOpen}
        onConfirmDelete={() => void handleConfirmDeleteTask()}
      />
    </div>
  );
}

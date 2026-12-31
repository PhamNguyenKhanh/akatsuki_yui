"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ProjectStatus, TaskPriority, TaskStatus } from "@prisma/client";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { StaleTaskRadarCard } from "@/components/dashboard/stale-task-radar-card";
import {
  getTransitionDeniedMessage,
  isAllowedDropTarget,
  KANBAN_COLUMNS,
  KanbanColumn,
} from "@/components/kanban/kanban-column";
import {
  buildKanbanBoardUrl,
  KANBAN_ALL_VALUE,
  KANBAN_UNASSIGNED_VALUE,
  KanbanFilterBar,
} from "@/components/kanban/kanban-filter-bar";
import type { TaskAssignableMemberOption } from "@/components/tasks/task-list-client";
import { TaskReviewModal, type TaskReviewModalMode } from "@/components/tasks/task-review-modal";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import type { KanbanBoardDTO, KanbanCardItemDTO } from "@/modules/sprints/kanban.service";
import type { SprintSummaryDTO } from "@/modules/sprints/sprint.types";
import { updateTaskStatusAction } from "@/modules/tasks/task.actions";

const MY_TASKS_STORAGE_KEY = "akatsuki:kanban:my-tasks";

interface KanbanBoardClientProps {
  projectId: string;
  currentUserId: string;
  initialBoard: KanbanBoardDTO;
  sprints: SprintSummaryDTO[];
  assignableMembers: TaskAssignableMemberOption[];
  initialFilters: {
    scope: "PROJECT" | "SPRINT" | "BACKLOG";
    sprintId?: string;
    search?: string;
    priority?: TaskPriority;
    assigneeId?: string;
    unassignedOnly?: boolean;
    overdueOnly?: boolean;
  };
}

export function KanbanBoardClient({
  projectId,
  currentUserId,
  initialBoard,
  sprints,
  assignableMembers,
  initialFilters,
}: KanbanBoardClientProps) {
  const router = useRouter();
  const [optimisticState, setOptimisticState] = React.useState<{
    base: KanbanBoardDTO;
    board: KanbanBoardDTO;
  } | null>(null);
  const board =
    optimisticState && optimisticState.base === initialBoard ? optimisticState.board : initialBoard;
  const [searchInput, setSearchInput] = React.useState(initialFilters.search ?? "");
  const [priorityFilter, setPriorityFilter] = React.useState<string>(
    initialFilters.priority ?? KANBAN_ALL_VALUE
  );
  const [assigneeFilter, setAssigneeFilter] = usePropSyncedState<string>(
    initialFilters.unassignedOnly
      ? KANBAN_UNASSIGNED_VALUE
      : (initialFilters.assigneeId ?? KANBAN_ALL_VALUE)
  );
  const [overdueFilter, setOverdueFilter] = React.useState<string>(
    initialFilters.overdueOnly ? "OVERDUE" : KANBAN_ALL_VALUE
  );

  const [draggingCard, setDraggingCard] = React.useState<KanbanCardItemDTO | null>(null);
  const [dragOverColumn, setDragOverColumn] = React.useState<TaskStatus | null>(null);
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const [boardError, setBoardError] = React.useState<string | null>(null);
  const [reviewModal, setReviewModal] = React.useState<{
    open: boolean;
    mode: TaskReviewModalMode;
    card: KanbanCardItemDTO | null;
  }>({ open: false, mode: "submit", card: null });

  const isArchived = board.project.status === ProjectStatus.ARCHIVED;
  const isMyTasksOnly = assigneeFilter === currentUserId;
  const staleById = React.useMemo(
    () => new Map(board.staleTasks.map((item) => [item.id, item])),
    [board.staleTasks]
  );

  React.useEffect(() => {
    if (initialFilters.assigneeId || initialFilters.unassignedOnly) {
      return;
    }
    try {
      if (window.localStorage.getItem(MY_TASKS_STORAGE_KEY) === "1") {
        router.replace(buildBoardUrl({ assignee: currentUserId }));
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function buildBoardUrl(overrides: {
    scope?: "PROJECT" | "SPRINT" | "BACKLOG";
    sprintId?: string;
    search?: string;
    priority?: string;
    assignee?: string;
    overdue?: string;
  }): string {
    return buildKanbanBoardUrl({
      projectId,
      scope: overrides.scope ?? initialFilters.scope,
      sprintId: overrides.sprintId !== undefined ? overrides.sprintId : initialFilters.sprintId,
      search: overrides.search !== undefined ? overrides.search : searchInput,
      priority: overrides.priority !== undefined ? overrides.priority : priorityFilter,
      assignee: overrides.assignee !== undefined ? overrides.assignee : assigneeFilter,
      overdue: overrides.overdue !== undefined ? overrides.overdue : overdueFilter,
    });
  }

  function handleToggleMyTasks() {
    const nextAssignee = isMyTasksOnly ? KANBAN_ALL_VALUE : currentUserId;
    try {
      window.localStorage.setItem(MY_TASKS_STORAGE_KEY, isMyTasksOnly ? "0" : "1");
    } catch {
      // Ignore storage access errors
    }
    setAssigneeFilter(nextAssignee);
    router.push(buildBoardUrl({ assignee: nextAssignee }));
  }

  function handleScopeSwitch(scope: "PROJECT" | "SPRINT" | "BACKLOG") {
    if (scope === "SPRINT") {
      const preferred =
        initialFilters.sprintId || sprints.find((s) => s.status === "ACTIVE")?.id || sprints[0]?.id;
      if (!preferred) {
        toast.info("Project chưa có Sprint nào. Vui lòng tạo Sprint trước.");
        return;
      }
      router.push(buildBoardUrl({ scope: "SPRINT", sprintId: preferred }));
      return;
    }
    router.push(buildBoardUrl({ scope, sprintId: undefined }));
  }

  async function handleStartProgress(card: KanbanCardItemDTO) {
    if (isArchived || busyTaskId) return;
    setBoardError(null);

    const prev = board;
    const nextTodo = prev.columns.TODO.filter((item) => item.id !== card.id);
    const updatedCard: KanbanCardItemDTO = {
      ...card,
      status: TaskStatus.IN_PROGRESS,
      permissions: {
        ...card.permissions,
        canStartProgress: false,
        canSubmitReview:
          prev.capabilities.canSubmitReview &&
          (prev.capabilities.isLeaderOrAdmin ||
            card.assignees.some((a) => a.userId === prev.capabilities.currentUserId)),
      },
    };
    setOptimisticState({
      base: initialBoard,
      board: {
        ...prev,
        columns: {
          ...prev.columns,
          TODO: nextTodo,
          IN_PROGRESS: [updatedCard, ...prev.columns.IN_PROGRESS],
        },
        counts: {
          ...prev.counts,
          TODO: Math.max(0, prev.counts.TODO - 1),
          IN_PROGRESS: prev.counts.IN_PROGRESS + 1,
        },
      },
    });

    setBusyTaskId(card.id);
    try {
      const result = await updateTaskStatusAction(card.id, TaskStatus.IN_PROGRESS);
      if (!result.ok) {
        setOptimisticState(null);
        setBoardError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(`Đã chuyển ${card.code} sang In Progress.`);
      router.refresh();
    } catch {
      const message = "Không thể chuyển trạng thái Task. Vui lòng thử lại.";
      setOptimisticState(null);
      setBoardError(message);
      toast.error(message);
    } finally {
      setBusyTaskId(null);
    }
  }

  function handleDropOnColumn(targetStatus: TaskStatus, event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOverColumn(null);

    const cardId = draggingCard?.id || event.dataTransfer.getData("text/plain");
    const card =
      draggingCard ??
      [
        ...board.columns.TODO,
        ...board.columns.IN_PROGRESS,
        ...board.columns.REVIEW,
        ...board.columns.DONE,
      ].find((item) => item.id === cardId);

    setDraggingCard(null);
    if (!card || isArchived || card.status === targetStatus) return;

    if (!isAllowedDropTarget(card, targetStatus)) {
      const msg = getTransitionDeniedMessage(card, targetStatus);
      setBoardError(msg);
      toast.error(msg);
      return;
    }

    if (card.status === TaskStatus.TODO && targetStatus === TaskStatus.IN_PROGRESS) {
      void handleStartProgress(card);
    } else if (card.status === TaskStatus.IN_PROGRESS && targetStatus === TaskStatus.REVIEW) {
      setReviewModal({ open: true, mode: "submit", card });
    } else if (card.status === TaskStatus.REVIEW && targetStatus === TaskStatus.DONE) {
      setReviewModal({ open: true, mode: "approve", card });
    } else if (card.status === TaskStatus.REVIEW && targetStatus === TaskStatus.IN_PROGRESS) {
      setReviewModal({ open: true, mode: "reject", card });
    }
  }

  return (
    <div className="space-y-4">
      <KanbanFilterBar
        projectId={projectId}
        scope={initialFilters.scope}
        sprintId={initialFilters.sprintId}
        sprints={sprints}
        assignableMembers={assignableMembers}
        searchInput={searchInput}
        priorityFilter={priorityFilter}
        assigneeFilter={assigneeFilter}
        overdueFilter={overdueFilter}
        isMyTasksOnly={isMyTasksOnly}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={() => router.push(buildBoardUrl({ search: searchInput }))}
        onScopeSwitch={handleScopeSwitch}
        onSprintChange={(sprintId) => router.push(buildBoardUrl({ scope: "SPRINT", sprintId }))}
        onToggleMyTasks={handleToggleMyTasks}
        onPriorityChange={(value) => {
          setPriorityFilter(value);
          router.push(buildBoardUrl({ priority: value }));
        }}
        onAssigneeChange={(value) => {
          setAssigneeFilter(value);
          try {
            window.localStorage.setItem(MY_TASKS_STORAGE_KEY, value === currentUserId ? "1" : "0");
          } catch {
            // Ignore storage access errors
          }
          router.push(buildBoardUrl({ assignee: value }));
        }}
        onOverdueChange={(value) => {
          setOverdueFilter(value);
          router.push(buildBoardUrl({ overdue: value }));
        }}
      />

      {isArchived && (
        <Alert>
          <AlertTitle>Project đã Archive (Chế độ chỉ đọc)</AlertTitle>
          <AlertDescription>
            Bạn vẫn có thể xem trạng thái Kanban nhưng không thể kéo thả hay chuyển trạng thái Task.
          </AlertDescription>
        </Alert>
      )}

      {board.truncated && (
        <Alert variant="warning">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Hiển thị giới hạn 250 Task trên Kanban Board</AlertTitle>
          <AlertDescription>
            Project có hơn 250 Task khớp bộ lọc. Vui lòng chuyển sang chế độ &ldquo;Theo
            Sprint&rdquo; hoặc thu hẹp bộ lọc để xem chính xác hơn.
          </AlertDescription>
        </Alert>
      )}

      {boardError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Không thể chuyển trạng thái Task</AlertTitle>
          <AlertDescription>{boardError}</AlertDescription>
        </Alert>
      )}

      {board.staleTasks.length > 0 && (
        <StaleTaskRadarCard
          staleTasks={board.staleTasks}
          isReadOnly={isArchived}
          variant="kanban"
        />
      )}

      {/* 4 Fixed Columns Kanban Board */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {KANBAN_COLUMNS.map((col) => (
          <KanbanColumn
            key={col.status}
            projectId={projectId}
            status={col.status}
            title={col.title}
            headerClass={col.headerClass}
            cards={board.columns[col.status]}
            staleById={staleById}
            isArchived={isArchived}
            busyTaskId={busyTaskId}
            draggingCard={draggingCard}
            isValidTarget={draggingCard !== null && isAllowedDropTarget(draggingCard, col.status)}
            isHovering={dragOverColumn === col.status}
            onDragOverColumn={(status) => {
              if (dragOverColumn !== status) setDragOverColumn(status);
            }}
            onDragLeaveColumn={(status) => {
              if (dragOverColumn === status) setDragOverColumn(null);
            }}
            onDropOnColumn={handleDropOnColumn}
            onDragStartCard={(c, event) => {
              setBoardError(null);
              setDraggingCard(c);
              event.dataTransfer.setData("text/plain", c.id);
              event.dataTransfer.effectAllowed = "move";
            }}
            onDragEndCard={() => {
              setDraggingCard(null);
              setDragOverColumn(null);
            }}
            onStartProgress={(c) => void handleStartProgress(c)}
            onOpenReviewModal={(c, mode) => setReviewModal({ open: true, mode, card: c })}
          />
        ))}
      </div>

      {reviewModal.card && (
        <TaskReviewModal
          open={reviewModal.open}
          onOpenChange={(open) => {
            if (!open) setReviewModal((prev) => ({ ...prev, open: false, card: null }));
          }}
          mode={reviewModal.mode}
          projectId={projectId}
          taskId={reviewModal.card.id}
          taskCode={reviewModal.card.code}
          taskTitle={reviewModal.card.title}
        />
      )}
    </div>
  );
}

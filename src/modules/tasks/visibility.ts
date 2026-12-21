import type { Prisma } from "@prisma/client";
import { isWorkspaceAdmin } from "@/modules/projects/project.access";
import type { AuthContext } from "@/types/auth";

/**
 * Prisma where filter matching only visible (non-hidden) sprints.
 */
export const VISIBLE_SPRINT_WHERE: Prisma.SprintWhereInput = {
  isHidden: false,
};

/**
 * Prisma where filter matching only effectively visible tasks:
 * neither the task itself nor its parent sprint is hidden.
 * Wrapped in `AND` so it never collides with caller `OR` clauses.
 */
export const VISIBLE_TASK_WHERE: Prisma.TaskWhereInput = {
  AND: [
    { isHidden: false },
    {
      OR: [{ sprintId: null }, { sprint: { isHidden: false } }],
    },
  ],
};

export function isTaskEffectivelyHidden(task: {
  isHidden: boolean;
  sprint?: { isHidden: boolean } | null;
}): boolean {
  return task.isHidden || Boolean(task.sprint?.isHidden);
}

/**
 * Only ADMIN actors may opt in to viewing hidden tasks/sprints.
 */
export function canActorIncludeHidden(actor: AuthContext, requested?: boolean): boolean {
  return Boolean(requested) && isWorkspaceAdmin(actor);
}

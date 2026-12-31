import type { Prisma } from "@prisma/client";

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

export function formatTaskCode(taskId: string): string {
  return `#${taskId.slice(0, 8)}`;
}

import { VISIBLE_SPRINT_WHERE, VISIBLE_TASK_WHERE } from "@/lib/domain-primitives";
import { isWorkspaceAdmin } from "@/modules/authorization/project-access";
import type { AuthContext } from "@/types/auth";

export { VISIBLE_SPRINT_WHERE, VISIBLE_TASK_WHERE };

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

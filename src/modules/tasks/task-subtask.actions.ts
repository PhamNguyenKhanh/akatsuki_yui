"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, toActionError } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type {
  CreateTaskSubtaskInput,
  CreateTaskSubtasksBatchInput,
} from "@/modules/tasks/task-subtask.schema";
import {
  createTaskSubtaskService,
  createTaskSubtasksBatchService,
  deleteTaskSubtaskService,
  reorderTaskSubtasksService,
  toggleTaskSubtaskService,
  type TaskSubtaskDTO,
} from "@/modules/tasks/task-subtask.service";

function revalidateSubtaskViews(projectId: string, taskId: string) {
  revalidatePath(`/projects/${projectId}/tasks/${taskId}`);
  revalidatePath(`/projects/${projectId}/kanban`);
  revalidatePath(`/projects/${projectId}/tasks`);
  revalidatePath(`/projects/${projectId}/backlog`);
}

export async function createTaskSubtaskAction(
  taskId: string,
  projectId: string,
  input: CreateTaskSubtaskInput
): Promise<ActionResult<TaskSubtaskDTO>> {
  try {
    const actor = await requireActiveUser();
    const created = await createTaskSubtaskService(actor, taskId, input);
    revalidateSubtaskViews(projectId, taskId);
    return { ok: true, data: created };
  } catch (error) {
    return toActionError(error, { action: "createTaskSubtaskAction" });
  }
}

export async function createTaskSubtasksBatchAction(
  taskId: string,
  projectId: string,
  input: CreateTaskSubtasksBatchInput
): Promise<ActionResult<TaskSubtaskDTO[]>> {
  try {
    const actor = await requireActiveUser();
    const created = await createTaskSubtasksBatchService(actor, taskId, input);
    revalidateSubtaskViews(projectId, taskId);
    return { ok: true, data: created };
  } catch (error) {
    return toActionError(error, { action: "createTaskSubtasksBatchAction" });
  }
}

export async function toggleTaskSubtaskAction(
  taskId: string,
  projectId: string,
  subtaskId: string,
  isCompleted: boolean
): Promise<ActionResult<TaskSubtaskDTO>> {
  try {
    const actor = await requireActiveUser();
    const updated = await toggleTaskSubtaskService(actor, taskId, subtaskId, isCompleted);
    revalidateSubtaskViews(projectId, taskId);
    return { ok: true, data: updated };
  } catch (error) {
    return toActionError(error, { action: "toggleTaskSubtaskAction" });
  }
}

export async function reorderTaskSubtasksAction(
  taskId: string,
  projectId: string,
  orderedSubtaskIds: string[]
): Promise<ActionResult<TaskSubtaskDTO[]>> {
  try {
    const actor = await requireActiveUser();
    const reordered = await reorderTaskSubtasksService(actor, taskId, { orderedSubtaskIds });
    revalidatePath(`/projects/${projectId}/tasks/${taskId}`);
    return { ok: true, data: reordered };
  } catch (error) {
    return toActionError(error, { action: "reorderTaskSubtasksAction" });
  }
}

export async function deleteTaskSubtaskAction(
  taskId: string,
  projectId: string,
  subtaskId: string
): Promise<ActionResult<{ subtaskId: string }>> {
  try {
    const actor = await requireActiveUser();
    const deleted = await deleteTaskSubtaskService(actor, taskId, subtaskId);
    revalidateSubtaskViews(projectId, taskId);
    return { ok: true, data: deleted };
  } catch (error) {
    return toActionError(error, { action: "deleteTaskSubtaskAction" });
  }
}

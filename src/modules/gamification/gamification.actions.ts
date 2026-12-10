"use server";

import { revalidatePath } from "next/cache";
import { enforceApiWriteRateLimit } from "@/lib/rate-limit";
import { type ActionResult, toActionError } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type { CreateKudosInput, EquipBadgeInput } from "@/modules/gamification/gamification.schema";
import {
  sendProjectKudosService,
  updateEquippedBadgeService,
  type TeamKudosDTO,
} from "@/modules/gamification/gamification.service";
import type { GamificationBadgeCodeValue } from "@/modules/gamification/gamification.constants";

export async function sendProjectKudosAction(
  projectId: string,
  input: CreateKudosInput
): Promise<ActionResult<TeamKudosDTO>> {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const created = await sendProjectKudosService(actor, projectId, input);

    revalidatePath("/dashboard");
    revalidatePath(`/projects/${projectId}`);
    revalidatePath(`/projects/${projectId}/reports`);
    revalidatePath("/profile");
    if (input.taskId) {
      revalidatePath(`/projects/${projectId}/tasks/${input.taskId}`);
    }

    return { ok: true, data: created };
  } catch (error) {
    return toActionError(error, { action: "sendProjectKudosAction" });
  }
}

export async function updateEquippedBadgeAction(
  input: EquipBadgeInput
): Promise<ActionResult<{ equippedBadgeCode: GamificationBadgeCodeValue | null }>> {
  try {
    const actor = await requireActiveUser();
    await enforceApiWriteRateLimit(actor.userId);
    const updated = await updateEquippedBadgeService(actor, input);

    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/projects");

    return { ok: true, data: updated };
  } catch (error) {
    return toActionError(error, { action: "updateEquippedBadgeAction" });
  }
}

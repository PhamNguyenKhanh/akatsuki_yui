"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, toActionError } from "@/lib/request";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type {
  MeetingMinutesPayloadInput,
  UpsertProjectMinutesConfigInput,
} from "@/modules/minutes/minutes.schema";
import {
  createMeetingMinutesService,
  deleteMeetingMinutesService,
  updateMeetingMinutesService,
  upsertProjectMinutesConfigService,
} from "@/modules/minutes/minutes.service";
import type { MeetingMinutesDTO, ProjectMinutesConfigDTO } from "@/modules/minutes/minutes.types";

function revalidateMinutesPaths(projectId: string) {
  revalidatePath(`/projects/${projectId}/minutes`);
  revalidatePath(`/projects/${projectId}/meetings`);
}

export async function upsertProjectMinutesConfigAction(
  projectId: string,
  input: UpsertProjectMinutesConfigInput
): Promise<ActionResult<ProjectMinutesConfigDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await upsertProjectMinutesConfigService(actor, projectId, input);
    revalidateMinutesPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "upsertProjectMinutesConfigAction" });
  }
}

export async function createMeetingMinutesAction(
  projectId: string,
  input: MeetingMinutesPayloadInput
): Promise<ActionResult<MeetingMinutesDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await createMeetingMinutesService(actor, projectId, input);
    revalidateMinutesPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "createMeetingMinutesAction" });
  }
}

export async function updateMeetingMinutesAction(
  projectId: string,
  minutesId: string,
  input: MeetingMinutesPayloadInput
): Promise<ActionResult<MeetingMinutesDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await updateMeetingMinutesService(actor, projectId, minutesId, input);
    revalidateMinutesPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "updateMeetingMinutesAction" });
  }
}

export async function deleteMeetingMinutesAction(
  projectId: string,
  minutesId: string
): Promise<ActionResult<{ id: string; projectId: string }>> {
  try {
    const actor = await requireActiveUser();
    const data = await deleteMeetingMinutesService(actor, projectId, minutesId);
    revalidateMinutesPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "deleteMeetingMinutesAction" });
  }
}

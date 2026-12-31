"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, toActionError } from "@/lib/request";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { hasPermission } from "@/modules/authorization/policy.service";
import { requireActiveUser } from "@/modules/authorization/require-auth";
import type {
  CreateMeetLinkInput,
  CreateProjectMeetingInput,
  UpdateMeetLinkInput,
  UpdateProjectMeetingInput,
} from "@/modules/meetings/meeting.schema";
import {
  cancelProjectMeetingService,
  createMeetLinkService,
  createProjectMeetingService,
  deleteMeetLinkService,
  deleteProjectMeetingService,
  getProjectMeetingsBundleService,
  updateMeetLinkService,
  updateProjectMeetingService,
} from "@/modules/meetings/meeting.service";
import type { MeetLinkDTO, ProjectMeetingDTO } from "@/modules/meetings/meeting.types";
import {
  findCommonFreeSlots,
  FREE_SLOT_DURATIONS,
  type FreeSlotDTO,
  type FreeSlotDurationMinutes,
} from "@/modules/schedule/free-slot-finder";
import { getProjectWeeklyScheduleService } from "@/modules/schedule/schedule.service";
import type { ScheduleMemberOptionDTO } from "@/modules/schedule/schedule.types";

function revalidateMeetingPaths(projectId: string) {
  revalidatePath(`/projects/${projectId}/meetings`);
  revalidatePath(`/projects/${projectId}`);
}

export async function createMeetLinkAction(
  projectId: string,
  input: CreateMeetLinkInput
): Promise<ActionResult<MeetLinkDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await createMeetLinkService(actor, projectId, input);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "createMeetLinkAction" });
  }
}

export async function updateMeetLinkAction(
  projectId: string,
  linkId: string,
  input: UpdateMeetLinkInput
): Promise<ActionResult<MeetLinkDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await updateMeetLinkService(actor, projectId, linkId, input);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "updateMeetLinkAction" });
  }
}

export async function deleteMeetLinkAction(
  projectId: string,
  linkId: string
): Promise<ActionResult<{ id: string; projectId: string }>> {
  try {
    const actor = await requireActiveUser();
    const data = await deleteMeetLinkService(actor, projectId, linkId);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "deleteMeetLinkAction" });
  }
}

export async function createProjectMeetingAction(
  projectId: string,
  input: CreateProjectMeetingInput
): Promise<ActionResult<ProjectMeetingDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await createProjectMeetingService(actor, projectId, input);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "createProjectMeetingAction" });
  }
}

export async function updateProjectMeetingAction(
  projectId: string,
  meetingId: string,
  input: UpdateProjectMeetingInput
): Promise<ActionResult<ProjectMeetingDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await updateProjectMeetingService(actor, projectId, meetingId, input);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "updateProjectMeetingAction" });
  }
}

export async function cancelProjectMeetingAction(
  projectId: string,
  meetingId: string
): Promise<ActionResult<ProjectMeetingDTO>> {
  try {
    const actor = await requireActiveUser();
    const data = await cancelProjectMeetingService(actor, projectId, meetingId);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "cancelProjectMeetingAction" });
  }
}

export async function deleteProjectMeetingAction(
  projectId: string,
  meetingId: string
): Promise<ActionResult<{ id: string; projectId: string }>> {
  try {
    const actor = await requireActiveUser();
    const data = await deleteProjectMeetingService(actor, projectId, meetingId);
    revalidateMeetingPaths(data.projectId);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error, { action: "deleteProjectMeetingAction" });
  }
}

export interface FreeSlotsBundleDTO {
  projectId: string;
  weekStart: string;
  weekEnd: string;
  todayYmd: string;
  durationMinutes: FreeSlotDurationMinutes;
  totalMembers: number;
  slots: FreeSlotDTO[];
  meetLinks: MeetLinkDTO[];
  members: ScheduleMemberOptionDTO[];
  canManageMeetings: boolean;
}

export async function getFreeSlotsBundleAction(
  projectId: string,
  options?: {
    weekStart?: string;
    durationMinutes?: FreeSlotDurationMinutes;
  }
): Promise<ActionResult<FreeSlotsBundleDTO>> {
  try {
    const actor = await requireActiveUser();
    const durationMinutes: FreeSlotDurationMinutes =
      options?.durationMinutes && FREE_SLOT_DURATIONS.includes(options.durationMinutes)
        ? options.durationMinutes
        : 120;

    const schedule = await getProjectWeeklyScheduleService(actor, projectId, {
      ...(options?.weekStart ? { weekStart: options.weekStart } : {}),
    });

    const canReadMeetings = hasPermission(actor, PERMISSIONS.MEETING_READ);
    const meetingBundle = canReadMeetings
      ? await getProjectMeetingsBundleService(actor, projectId)
      : null;

    const nowMs = Date.parse(schedule.nowIso);
    const slots = findCommonFreeSlots({
      days: schedule.days,
      members: schedule.members,
      occurrences: schedule.occurrences,
      meetings: meetingBundle?.meetings ?? [],
      durationMinutes,
      nowMs: Number.isFinite(nowMs) ? nowMs : Date.now(),
      projectEndDate: schedule.projectEndDate,
      maxResults: 8,
    });

    const trackableMembers = schedule.members.filter((m) => m.projectRole !== "INSTRUCTOR");

    return {
      ok: true,
      data: {
        projectId: schedule.projectId,
        weekStart: schedule.weekStart,
        weekEnd: schedule.weekEnd,
        todayYmd: schedule.todayYmd,
        durationMinutes,
        totalMembers: trackableMembers.length,
        slots,
        meetLinks: meetingBundle?.meetLinks ?? [],
        members: trackableMembers,
        canManageMeetings: meetingBundle?.capabilities.canManage ?? false,
      },
    };
  } catch (error) {
    return toActionError(error, { action: "getFreeSlotsBundleAction" });
  }
}

import { HCM_UTC_OFFSET_MS } from "@/lib/timezone";
import type {
  ScheduleOccurrenceDTO,
  ScheduleRecurrenceScope,
} from "@/modules/schedule/schedule.types";

export const ALL_MEMBERS_VALUE = "__ALL__";

export type ViewMode = "TEAM" | "MINE";
export type RepeatMode = "SPECIFIC_WEEKS" | "UNTIL_PROJECT_END";

export interface ModalState {
  mode: "create" | "edit";
  occurrence?: ScheduleOccurrenceDTO;
  date: string;
  startTime: string;
  endTime: string;
  endAtMidnight: boolean;
  isRecurring: boolean;
  repeatMode: RepeatMode;
  repeatWeeks: string;
  note: string;
  scope: ScheduleRecurrenceScope;
  errorMessage: string | null;
}

export function getShortMemberName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 2) return fullName;
  return parts.slice(-2).join(" ");
}

export function formatShortDdMm(ymd: string): string {
  const [, month, day] = ymd.split("-");
  return `${day}/${month}`;
}

export function getHcmCurrentMinutes(nowMs: number): number {
  const d = new Date(nowMs + HCM_UTC_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export const SCOPE_OPTIONS: ReadonlyArray<{
  value: ScheduleRecurrenceScope;
  label: string;
  description: string;
}> = [
  {
    value: "THIS_WEEK",
    label: "Chỉ áp dụng tuần này",
    description: "Chỉ thay đổi hoặc bỏ riêng ngày này, các tuần khác giữ nguyên.",
  },
  {
    value: "THIS_AND_FUTURE",
    label: "Từ tuần này trở đi",
    description: "Giữ các tuần trước đó nguyên vẹn và áp dụng thay đổi từ tuần này về sau.",
  },
  {
    value: "ALL_SERIES",
    label: "Toàn bộ chuỗi lặp lại",
    description: "Áp dụng cho toàn bộ các tuần của lịch lặp lại này.",
  },
];

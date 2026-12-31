"use client";

import * as React from "react";
import { Plus, Repeat, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CardContent } from "@/components/ui/card";
import { hcmDateTimeInstant } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import {
  minutesToHhmm,
  SCHEDULE_TIME_BLOCKS,
  type ProjectWeeklyScheduleDTO,
  type ScheduleOccurrenceDTO,
} from "@/modules/schedule/schedule.types";
import {
  ALL_MEMBERS_VALUE,
  formatShortDdMm,
  getShortMemberName,
  type ViewMode,
} from "./schedule-client-helpers";

interface ScheduleWeekGridProps {
  schedule: ProjectWeeklyScheduleDTO;
  visibleBlocks: typeof SCHEDULE_TIME_BLOCKS;
  filteredOccurrences: ScheduleOccurrenceDTO[];
  currentUserId: string;
  viewMode: ViewMode;
  selectedMemberId: string;
  totalTrackableMembers: number;
  referenceNowMs: number;
  isArchived: boolean;
  canCreate: boolean;
  canManageMeetings: boolean;
  onOpenCreate: (dateYmd: string, startMinute: number, endMinute: number) => void;
  onOpenEdit: (occ: ScheduleOccurrenceDTO) => void;
  onQuickCreateMeeting: (slot: { date: string; startTime: string; endTime: string }) => void;
}

export function ScheduleWeekGrid({
  schedule,
  visibleBlocks,
  filteredOccurrences,
  currentUserId,
  viewMode,
  selectedMemberId,
  totalTrackableMembers,
  referenceNowMs,
  isArchived,
  canCreate,
  canManageMeetings,
  onOpenCreate,
  onOpenEdit,
  onQuickCreateMeeting,
}: ScheduleWeekGridProps) {
  return (
    <CardContent className="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] table-fixed border-collapse text-left text-xs">
          <colgroup>
            <col className="w-28" />
            {schedule.days.map((day) => (
              <col key={day.date} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="border-r border-border px-3 py-2.5 font-semibold text-muted-foreground">
                Khung giờ
              </th>
              {schedule.days.map((day) => {
                const isToday = day.date === schedule.todayYmd;
                return (
                  <th
                    key={day.date}
                    className={cn(
                      "border-r border-border px-2.5 py-2.5 last:border-r-0",
                      isToday && "bg-primary/10"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-semibold text-foreground">
                        {day.fullLabel}
                      </span>
                      {isToday && (
                        <Badge variant="default" className="shrink-0 px-1.5 py-0 text-[10px]">
                          Hôm nay
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 font-normal text-muted-foreground">
                      {formatShortDdMm(day.date)}
                    </p>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {visibleBlocks.map((block) => (
              <tr key={block.startMinute} className="align-top">
                <td className="border-r border-border bg-muted/20 px-3 py-2.5 font-mono text-[11px] font-medium whitespace-nowrap text-muted-foreground">
                  {block.label}
                </td>
                {schedule.days.map((day) => {
                  const isToday = day.date === schedule.todayYmd;
                  const blockEndInstant = hcmDateTimeInstant(
                    day.date,
                    minutesToHhmm(block.endMinute)
                  );
                  const isPastBlock = blockEndInstant.getTime() <= referenceNowMs;
                  const isAfterProjectEnd = day.date > schedule.projectEndDate;
                  const canQuickAddCell = canCreate && !isPastBlock && !isAfterProjectEnd;
                  const canQuickCreateMeeting =
                    canManageMeetings && !isArchived && !isPastBlock && !isAfterProjectEnd;
                  const openQuickMeetingForCell = () =>
                    onQuickCreateMeeting({
                      date: day.date,
                      startTime: minutesToHhmm(block.startMinute),
                      endTime: minutesToHhmm(block.endMinute),
                    });

                  const cellOccurrences = filteredOccurrences.filter(
                    (occ) =>
                      occ.date === day.date &&
                      occ.startMinute < block.endMinute &&
                      occ.endMinute > block.startMinute
                  );

                  const busyUserCount = new Set(cellOccurrences.map((occ) => occ.userId)).size;
                  const showGroupIndicator =
                    viewMode === "TEAM" &&
                    selectedMemberId === ALL_MEMBERS_VALUE &&
                    totalTrackableMembers > 0;

                  return (
                    <td
                      key={`${day.date}-${block.startMinute}`}
                      onClick={(event) => {
                        if (!canQuickCreateMeeting) return;
                        if ((event.target as HTMLElement).closest("button")) return;
                        openQuickMeetingForCell();
                      }}
                      title={
                        canQuickCreateMeeting
                          ? `Click vào ô để tạo nhanh cuộc họp (${day.fullLabel} ${block.label})`
                          : undefined
                      }
                      className={cn(
                        "group relative min-w-0 border-r border-border p-1.5 align-top transition-colors last:border-r-0",
                        isToday && "bg-primary/[0.03]",
                        (canQuickAddCell || canQuickCreateMeeting) && "hover:bg-accent/35",
                        canQuickCreateMeeting && "cursor-pointer"
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-1">
                        {showGroupIndicator ? (
                          busyUserCount === 0 ? (
                            <span className="truncate whitespace-nowrap rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                              Cả nhóm rảnh
                            </span>
                          ) : (
                            <span className="truncate whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                              {busyUserCount}/{totalTrackableMembers} bận
                            </span>
                          )
                        ) : (
                          <span />
                        )}

                        <div className="flex shrink-0 items-center gap-0.5">
                          {canQuickCreateMeeting && (
                            <button
                              type="button"
                              onClick={openQuickMeetingForCell}
                              title={`Tạo nhanh cuộc họp ${day.fullLabel} (${block.label})`}
                              aria-label={`Tạo nhanh cuộc họp ${day.fullLabel} ${block.label}`}
                              className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded border border-transparent text-primary/70 opacity-60 transition hover:border-border hover:bg-card hover:text-primary group-hover:opacity-100"
                            >
                              <Video className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canQuickAddCell && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCreate(day.date, block.startMinute, block.endMinute)
                              }
                              title={`Thêm lịch bận ${day.fullLabel} (${block.label})`}
                              aria-label={`Thêm lịch bận ${day.fullLabel} ${block.label}`}
                              className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded border border-transparent text-muted-foreground opacity-60 transition hover:border-border hover:bg-card hover:text-foreground group-hover:opacity-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1">
                        {cellOccurrences.map((occ) => {
                          const isMine = occ.userId === currentUserId;
                          return (
                            <button
                              key={`${occ.entryId}-${occ.date}-${block.startMinute}`}
                              type="button"
                              onClick={() => onOpenEdit(occ)}
                              className={cn(
                                "block w-full min-w-0 cursor-pointer overflow-hidden rounded border px-2 py-1 text-left transition",
                                isMine
                                  ? "border-primary/40 bg-primary/10 text-foreground hover:bg-primary/15"
                                  : "border-border bg-secondary/70 text-secondary-foreground hover:bg-secondary"
                              )}
                            >
                              <div className="flex min-w-0 items-center justify-between gap-1">
                                <span className="truncate text-[11px] font-semibold">
                                  {viewMode === "TEAM"
                                    ? getShortMemberName(occ.userFullName)
                                    : `${occ.startTime}–${occ.endTime}`}
                                </span>
                                {occ.isRecurring && (
                                  <Repeat
                                    className="h-3 w-3 shrink-0 text-muted-foreground"
                                    aria-label="Lặp lại hàng tuần"
                                  />
                                )}
                              </div>
                              {viewMode === "TEAM" && (
                                <p className="truncate font-mono text-[10px] text-muted-foreground">
                                  {occ.startTime}–{occ.endTime}
                                </p>
                              )}
                              <p className="line-clamp-2 break-words text-[11px] text-muted-foreground">
                                {occ.note?.trim() || "Bận"}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CardContent>
  );
}

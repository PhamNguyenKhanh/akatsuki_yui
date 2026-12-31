"use client";

import * as React from "react";
import { CalendarClock, ChevronLeft, ChevronRight, Clock, Plus, User, Users } from "lucide-react";
import { FreeSlotFinderDialog } from "@/components/schedule/free-slot-finder-dialog";
import { Button } from "@/components/ui/button";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addDaysToYmd, formatHcmDateVi } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import type { ProjectWeeklyScheduleDTO } from "@/modules/schedule/schedule.types";
import { ALL_MEMBERS_VALUE, type ViewMode } from "./schedule-client-helpers";

interface ScheduleToolbarProps {
  projectId: string;
  schedule: ProjectWeeklyScheduleDTO;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  selectedMemberId: string;
  onSelectedMemberChange: (memberId: string) => void;
  hasNightEntries: boolean;
  effectiveShowNightHours: boolean;
  onToggleNightHours: () => void;
  canOpenHeaderCreate: boolean;
  defaultCreateDate: string;
  onNavigateWeek: (targetYmd: string) => void;
  onOpenCreate: (dateYmd: string, startMinute: number, endMinute: number) => void;
}

export function ScheduleToolbar({
  projectId,
  schedule,
  viewMode,
  onViewModeChange,
  selectedMemberId,
  onSelectedMemberChange,
  hasNightEntries,
  effectiveShowNightHours,
  onToggleNightHours,
  canOpenHeaderCreate,
  defaultCreateDate,
  onNavigateWeek,
  onOpenCreate,
}: ScheduleToolbarProps) {
  return (
    <CardHeader className="gap-4 border-b border-border pb-4">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarClock className="h-5 w-5 text-primary" />
            <span>
              Thời khóa biểu tuần ({formatHcmDateVi(schedule.weekStart)} –{" "}
              {formatHcmDateVi(schedule.weekEnd)})
            </span>
          </CardTitle>
          <CardDescription className="mt-1">
            Click trực tiếp vào ô 2 giờ từ hiện tại trở đi để ghi chú lịch bận (giới hạn đến hạn
            chót Project: <strong>{formatHcmDateVi(schedule.projectEndDate)}</strong>).
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigateWeek(addDaysToYmd(schedule.weekStart, -7))}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Tuần trước</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigateWeek(schedule.todayYmd)}
          >
            Tuần hiện tại
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigateWeek(addDaysToYmd(schedule.weekStart, 7))}
          >
            <span>Tuần sau</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            aria-label="Chọn ngày để chuyển tuần"
            value={schedule.weekStart}
            onChange={(e) => {
              if (e.target.value) onNavigateWeek(e.target.value);
            }}
            className="h-8 w-auto text-xs"
          />
          {canOpenHeaderCreate && (
            <Button
              type="button"
              size="sm"
              onClick={() => onOpenCreate(defaultCreateDate, 480, 600)}
            >
              <Plus className="h-4 w-4" />
              <span>Thêm lịch bận</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter & View Mode Toolbar */}
      <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => onViewModeChange("TEAM")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "TEAM"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Lịch cả nhóm</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("MINE")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "MINE"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="h-3.5 w-3.5" />
            <span>Lịch của tôi</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "TEAM" && (
            <Select value={selectedMemberId} onValueChange={onSelectedMemberChange}>
              <SelectTrigger className="h-8 w-52 text-xs" aria-label="Lọc theo thành viên">
                <SelectValue placeholder="Tất cả thành viên" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_MEMBERS_VALUE}>
                  Tất cả thành viên ({schedule.members.length})
                </SelectItem>
                {schedule.members.map((member) => (
                  <SelectItem key={member.userId} value={member.userId}>
                    {member.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <FreeSlotFinderDialog
            projectId={projectId}
            initialWeekStart={schedule.weekStart}
            triggerClassName="h-8 text-xs"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={hasNightEntries}
            onClick={onToggleNightHours}
            className="h-8 text-xs"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>
              {effectiveShowNightHours ? "Ẩn khung 00:00–06:00" : "Hiện khung 00:00–06:00"}
            </span>
          </Button>
        </div>
      </div>
    </CardHeader>
  );
}

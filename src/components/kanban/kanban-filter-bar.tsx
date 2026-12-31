"use client";

import * as React from "react";
import Link from "next/link";
import { TaskPriority } from "@prisma/client";
import { Layers, Search, UserCheck } from "lucide-react";
import type { TaskAssignableMemberOption } from "@/components/tasks/task-list-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SprintSummaryDTO } from "@/modules/sprints/sprint.types";

export const KANBAN_ALL_VALUE = "ALL";
export const KANBAN_UNASSIGNED_VALUE = "UNASSIGNED";

export function buildKanbanBoardUrl(params: {
  projectId: string;
  scope: "PROJECT" | "SPRINT" | "BACKLOG";
  sprintId?: string;
  search: string;
  priority: string;
  assignee: string;
  overdue: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("scope", params.scope);
  if (params.scope === "SPRINT" && params.sprintId) {
    qs.set("sprintId", params.sprintId);
  }
  if (params.search.trim()) qs.set("search", params.search.trim());
  if (params.priority && params.priority !== KANBAN_ALL_VALUE) qs.set("priority", params.priority);
  if (params.assignee === KANBAN_UNASSIGNED_VALUE) {
    qs.set("unassignedOnly", "true");
  } else if (params.assignee && params.assignee !== KANBAN_ALL_VALUE) {
    qs.set("assigneeId", params.assignee);
  }
  if (params.overdue === "OVERDUE") qs.set("overdueOnly", "true");

  return `/projects/${params.projectId}/kanban?${qs.toString()}`;
}

interface KanbanFilterBarProps {
  projectId: string;
  scope: "PROJECT" | "SPRINT" | "BACKLOG";
  sprintId?: string;
  sprints: SprintSummaryDTO[];
  assignableMembers: TaskAssignableMemberOption[];
  searchInput: string;
  priorityFilter: string;
  assigneeFilter: string;
  overdueFilter: string;
  isMyTasksOnly: boolean;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: () => void;
  onScopeSwitch: (scope: "PROJECT" | "SPRINT" | "BACKLOG") => void;
  onSprintChange: (sprintId: string) => void;
  onToggleMyTasks: () => void;
  onPriorityChange: (value: string) => void;
  onAssigneeChange: (value: string) => void;
  onOverdueChange: (value: string) => void;
}

export function KanbanFilterBar({
  projectId,
  scope,
  sprintId,
  sprints,
  assignableMembers,
  searchInput,
  priorityFilter,
  assigneeFilter,
  overdueFilter,
  isMyTasksOnly,
  onSearchInputChange,
  onSearchSubmit,
  onScopeSwitch,
  onSprintChange,
  onToggleMyTasks,
  onPriorityChange,
  onAssigneeChange,
  onOverdueChange,
}: KanbanFilterBarProps) {
  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={scope === "PROJECT" ? "default" : "outline"}
              onClick={() => onScopeSwitch("PROJECT")}
            >
              Toàn bộ Project
            </Button>
            <Button
              type="button"
              size="sm"
              variant={scope === "SPRINT" ? "default" : "outline"}
              disabled={sprints.length === 0}
              onClick={() => onScopeSwitch("SPRINT")}
            >
              Theo Sprint
            </Button>
            <Button
              type="button"
              size="sm"
              variant={scope === "BACKLOG" ? "default" : "outline"}
              onClick={() => onScopeSwitch("BACKLOG")}
            >
              Product Backlog
            </Button>

            {scope === "SPRINT" && sprints.length > 0 && (
              <Select value={sprintId ?? sprints[0].id} onValueChange={onSprintChange}>
                <SelectTrigger className="w-[240px]">
                  <SelectValue placeholder="Chọn Sprint..." />
                </SelectTrigger>
                <SelectContent>
                  {sprints.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={isMyTasksOnly ? "default" : "outline"}
              onClick={onToggleMyTasks}
              aria-pressed={isMyTasksOnly}
            >
              <UserCheck className="h-4 w-4" />
              <span>Việc của tôi</span>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/projects/${projectId}/backlog`}>
                <Layers className="h-4 w-4" />
                <span>Backlog</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/projects/${projectId}/sprints`}>
                <span>Sprints</span>
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-2 md:grid-cols-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="flex gap-2 md:col-span-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
                placeholder="Tìm kiếm Task trên Board..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="secondary">
              Lọc
            </Button>
          </form>

          <Select value={priorityFilter} onValueChange={onPriorityChange}>
            <SelectTrigger>
              <SelectValue placeholder="Độ ưu tiên" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={KANBAN_ALL_VALUE}>Mọi độ ưu tiên</SelectItem>
              <SelectItem value={TaskPriority.CRITICAL}>Critical</SelectItem>
              <SelectItem value={TaskPriority.HIGH}>High</SelectItem>
              <SelectItem value={TaskPriority.MEDIUM}>Medium</SelectItem>
              <SelectItem value={TaskPriority.LOW}>Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={assigneeFilter} onValueChange={onAssigneeChange}>
            <SelectTrigger>
              <SelectValue placeholder="Người thực hiện" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={KANBAN_ALL_VALUE}>Tất cả thành viên</SelectItem>
              <SelectItem value={KANBAN_UNASSIGNED_VALUE}>Chưa phân công</SelectItem>
              {assignableMembers.map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  {member.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={overdueFilter} onValueChange={onOverdueChange}>
            <SelectTrigger>
              <SelectValue placeholder="Hạn chót" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={KANBAN_ALL_VALUE}>Mọi hạn chót</SelectItem>
              <SelectItem value="OVERDUE">Chỉ Task quá hạn</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

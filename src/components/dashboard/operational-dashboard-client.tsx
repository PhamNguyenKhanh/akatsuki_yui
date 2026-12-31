"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Bell, FolderKanban } from "lucide-react";
import { DailyStandupQuickCard } from "@/components/dashboard/daily-standup-quick-card";
import { DashboardActiveSprintCard } from "@/components/dashboard/dashboard-active-sprint-card";
import { DashboardActivitySection } from "@/components/dashboard/dashboard-activity-section";
import { DashboardKpiGrid } from "@/components/dashboard/dashboard-kpi-grid";
import { MyDayFocusCard } from "@/components/dashboard/my-day-focus-card";
import { StaleTaskRadarCard } from "@/components/dashboard/stale-task-radar-card";
import { TeamStreakCard } from "@/components/gamification/team-streak-card";
import { RoleBadge } from "@/components/shared/status-badge";
import { MyAssignedTasksCard } from "@/components/tasks/my-assigned-tasks-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { OperationalDashboardDTO } from "@/modules/dashboard/dashboard.service";
import type { MyDayFocusDTO } from "@/modules/dashboard/my-day-focus.service";
import type { ProjectGamificationOverviewDTO } from "@/modules/gamification/gamification.service";

interface OperationalDashboardClientProps {
  actorName: string;
  actorEmail: string;
  actorRoles: string[];
  permissionCount: number;
  dashboard: OperationalDashboardDTO;
  myFocus?: MyDayFocusDTO;
  gamificationOverview?: ProjectGamificationOverviewDTO | null;
}

export function OperationalDashboardClient({
  actorName,
  actorEmail,
  actorRoles,
  permissionCount: _permissionCount,
  dashboard,
  myFocus,
  gamificationOverview = null,
}: OperationalDashboardClientProps) {
  const router = useRouter();
  const {
    permissions,
    accessibleProjects,
    selectedProject,
    workspaceProjectSummary,
    accountSummary,
    notificationSummary,
    taskSummary,
    timelineProgress,
    sprintSummary,
    activeSprints,
    myAssignedTasks,
    recentActivity,
  } = dashboard;

  const displayedSprints =
    activeSprints.length > 0 ? activeSprints : sprintSummary ? [sprintSummary] : [];

  function handleProjectChange(projectId: string) {
    router.push(`/dashboard?projectId=${encodeURIComponent(projectId)}`);
  }

  return (
    <div className="space-y-6">
      {/* Header & Project Switcher */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Operational Dashboard
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Xin chào, {actorName}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{actorEmail}</span>
            <span>·</span>
            {actorRoles.map((role) => (
              <RoleBadge key={role} role={role} />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {permissions.canReadNotifications && notificationSummary && (
            <Button asChild variant="outline" size="sm">
              <Link href="/notifications">
                <Bell className="h-4 w-4" />
                Thông báo
                {notificationSummary.unreadCount > 0 && (
                  <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[11px]">
                    {notificationSummary.unreadCount}
                  </Badge>
                )}
              </Link>
            </Button>
          )}

          {accessibleProjects.length > 0 && selectedProject && (
            <div className="flex min-w-[260px] flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Project đang theo dõi
              </span>
              <Select value={selectedProject.id} onValueChange={handleProjectChange}>
                <SelectTrigger aria-label="Chọn Project trên Dashboard">
                  <SelectValue placeholder="Chọn Project" />
                </SelectTrigger>
                <SelectContent>
                  {accessibleProjects.map((proj) => (
                    <SelectItem key={proj.id} value={proj.id}>
                      {proj.name} (
                      {proj.status === "ACTIVE"
                        ? "ACTIVE"
                        : proj.status === "ARCHIVED"
                          ? "Archived"
                          : "Created"}
                      )
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {myFocus && <MyDayFocusCard focus={myFocus} />}

      {/* Selected Project Read-Only Banner when ARCHIVED (DEC-053) */}
      {selectedProject?.isReadOnly && (
        <Alert>
          <Archive className="h-4 w-4" />
          <AlertTitle>Đang xem Project ở trạng thái Đã lưu trữ (Archived · Read-only)</AlertTitle>
          <AlertDescription>
            Project <strong>{selectedProject.name}</strong> đã lưu trữ. Bạn vẫn có thể kiểm tra toàn
            bộ tiến độ, Sprint, báo cáo và lịch sử hoạt động nhưng mọi thao tác chỉnh sửa đã được
            khóa.
          </AlertDescription>
        </Alert>
      )}

      {/* Team Gamification Pulse (Streak, Sprint Momentum & Recent Kudos) */}
      {gamificationOverview ? <TeamStreakCard overview={gamificationOverview} /> : null}

      {/* Project Hero Operational Overview */}
      {selectedProject ? (
        <DashboardKpiGrid
          selectedProject={selectedProject}
          permissions={permissions}
          taskSummary={taskSummary}
          timelineProgress={timelineProgress}
          displayedSprints={displayedSprints}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderKanban className="h-4 w-4 text-primary" />
              Chưa có Project khả dụng
            </CardTitle>
            <CardDescription>
              Bạn hiện chưa tham gia Project nào hoặc chưa được cấp quyền xem thông tin Project.
            </CardDescription>
          </CardHeader>
          {permissions.canCreateProject && (
            <CardContent>
              <Button asChild size="sm">
                <Link href="/projects/new">Tạo Project đầu tiên</Link>
              </Button>
            </CardContent>
          )}
        </Card>
      )}

      {/* Daily Standup 30s Quick Check-in */}
      {dashboard.todayStandup && <DailyStandupQuickCard standup={dashboard.todayStandup} />}

      {/* Stale Task Radar (>= 48h / >= 72h without activity) */}
      {permissions.canReadTasks && selectedProject && (
        <StaleTaskRadarCard
          staleTasks={dashboard.staleTasks}
          isReadOnly={selectedProject.isReadOnly}
          variant="dashboard"
        />
      )}

      {/* Middle Grid: Sprint Progress + My Assigned Tasks */}
      <div className="grid gap-4 lg:grid-cols-2">
        {permissions.canReadSprints && selectedProject && (
          <DashboardActiveSprintCard
            selectedProject={selectedProject}
            activeSprints={activeSprints}
            displayedSprints={displayedSprints}
          />
        )}

        {permissions.canReadTasks && <MyAssignedTasksCard tasks={myAssignedTasks} />}
      </div>

      {/* Bottom Row: Recent Activity (DEC-052 filtered) + Workspace Admin Summary Cards */}
      <DashboardActivitySection
        actorRoles={actorRoles}
        permissions={permissions}
        selectedProject={selectedProject}
        recentActivity={recentActivity}
        workspaceProjectSummary={workspaceProjectSummary}
        accountSummary={accountSummary}
      />
    </div>
  );
}

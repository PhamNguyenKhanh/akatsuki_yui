"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SprintStatus } from "@prisma/client";
import { toast } from "sonner";
import { useGamification } from "@/components/gamification/gamification-provider";
import { ReportsWrappedTab } from "@/components/gamification/reports-wrapped-tab";
import type { ReportProjectOption, ReportTab } from "@/components/reports/reports-constants";
import { ReportsFilterToolbar } from "@/components/reports/reports-filter-toolbar";
import { ReportsMembersTab } from "@/components/reports/reports-members-tab";
import { ReportsOverviewTab } from "@/components/reports/reports-overview-tab";
import { ReportsSprintsTab } from "@/components/reports/reports-sprints-tab";
import { ReportsWorkloadTab } from "@/components/reports/reports-workload-tab";
import { WeeklyReportTab } from "@/components/reports/weekly-report-tab";
import type {
  ProjectGamificationOverviewDTO,
  SprintWrappedDTO,
} from "@/modules/gamification/gamification.service";
import type { MemberContributionReportDTO } from "@/modules/reports/member-contribution.service";
import type { ProjectAnalyticsDTO } from "@/modules/reports/project-analytics.service";
import type { AnalyticsPreset } from "@/modules/reports/report.schema";
import type { ProjectSprintReportDTO } from "@/modules/reports/sprint-report.service";
import type { SavedWeeklyReportDTO } from "@/modules/reports/weekly-report.service";
import type { SprintAnalyticsDTO } from "@/modules/sprints/sprint-analytics.service";

export type { ReportProjectOption };

interface ProjectReportsClientProps {
  accessibleProjects: ReportProjectOption[];
  initialAnalytics: ProjectAnalyticsDTO;
  initialMemberContribution: MemberContributionReportDTO;
  initialSprintReport: ProjectSprintReportDTO;
  initialBurndown: SprintAnalyticsDTO | null;
  initialGamificationOverview?: ProjectGamificationOverviewDTO | null;
  initialSprintWrapped?: SprintWrappedDTO | null;
  initialWeeklyReports?: SavedWeeklyReportDTO[];
  isAdmin?: boolean;
  initialTab?: ReportTab;
  switcherMode: "project-route" | "global-reports";
  canReadSprints?: boolean;
}

export function ProjectReportsClient({
  accessibleProjects,
  initialAnalytics,
  initialMemberContribution,
  initialSprintReport,
  initialBurndown,
  initialGamificationOverview = null,
  initialSprintWrapped = null,
  initialWeeklyReports = [],
  isAdmin = false,
  initialTab = "overview",
  switcherMode,
  canReadSprints = true,
}: ProjectReportsClientProps) {
  const router = useRouter();
  const { enabled: gamificationEnabled } = useGamification();
  const [activeTab, setActiveTab] = React.useState<ReportTab>(initialTab);
  const [analytics, setAnalytics] = React.useState<ProjectAnalyticsDTO>(initialAnalytics);
  const [memberContribution, setMemberContribution] =
    React.useState<MemberContributionReportDTO>(initialMemberContribution);
  const [sprintReport] = React.useState<ProjectSprintReportDTO>(initialSprintReport);

  const [preset, setPreset] = React.useState<AnalyticsPreset>(
    (initialAnalytics.window.preset as AnalyticsPreset) ?? "30d"
  );
  const [customFrom, setCustomFrom] = React.useState<string>(initialAnalytics.window.fromYmd);
  const [customTo, setCustomTo] = React.useState<string>(initialAnalytics.window.toYmd);
  const [includeRemoved, setIncludeRemoved] = React.useState<boolean>(
    initialMemberContribution.includeRemoved
  );
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [selectedSprintIdForBurndown, setSelectedSprintIdForBurndown] = React.useState<string>(
    initialBurndown?.sprintId ?? initialSprintReport.sprints[0]?.sprintId ?? ""
  );
  const [burndownData, setBurndownData] = React.useState<SprintAnalyticsDTO | null>(
    initialBurndown
  );
  const [burndownLoading, setBurndownLoading] = React.useState<boolean>(false);

  const projectId = analytics.projectId;

  function buildTimeframeParams(
    targetPreset: AnalyticsPreset,
    fromVal: string,
    toVal: string,
    withIncludeRemoved?: boolean
  ): URLSearchParams {
    const params = new URLSearchParams();
    params.set("preset", targetPreset);
    if (targetPreset === "custom") {
      params.set("from", fromVal);
      params.set("to", toVal);
    }
    if (withIncludeRemoved !== undefined) {
      params.set("includeRemoved", String(withIncludeRemoved));
    }
    return params;
  }

  async function refreshWindowData(
    nextPreset: AnalyticsPreset,
    fromVal: string,
    toVal: string,
    nextIncludeRemoved: boolean
  ) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const analyticsParams = buildTimeframeParams(nextPreset, fromVal, toVal);
      const memberParams = buildTimeframeParams(nextPreset, fromVal, toVal, nextIncludeRemoved);

      const [analyticsRes, memberRes] = await Promise.all([
        fetch(`/api/v1/reports/projects/${projectId}?${analyticsParams.toString()}`),
        fetch(`/api/v1/reports/projects/${projectId}/members?${memberParams.toString()}`),
      ]);

      const analyticsJson = await analyticsRes.json();
      if (!analyticsRes.ok) {
        throw new Error(analyticsJson?.error?.message ?? "Không thể tải dữ liệu phân tích.");
      }

      const memberJson = await memberRes.json();
      if (!memberRes.ok) {
        throw new Error(memberJson?.error?.message ?? "Không thể tải dữ liệu đóng góp thành viên.");
      }

      setAnalytics(analyticsJson.data);
      setMemberContribution(memberJson.data);
      setPreset(analyticsJson.data.window.preset);
      setCustomFrom(analyticsJson.data.window.fromYmd);
      setCustomTo(analyticsJson.data.window.toYmd);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Đã xảy ra lỗi khi cập nhật báo cáo.");
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshMembersOnly(nextIncludeRemoved: boolean) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const memberParams = buildTimeframeParams(preset, customFrom, customTo, nextIncludeRemoved);
      const memberRes = await fetch(
        `/api/v1/reports/projects/${projectId}/members?${memberParams.toString()}`
      );
      const memberJson = await memberRes.json();
      if (!memberRes.ok) {
        throw new Error(memberJson?.error?.message ?? "Không thể cập nhật danh sách thành viên.");
      }
      setMemberContribution(memberJson.data);
      setIncludeRemoved(nextIncludeRemoved);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Không thể tải báo cáo thành viên.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSelectSprintBurndown(nextSprintId: string) {
    setSelectedSprintIdForBurndown(nextSprintId);
    if (!nextSprintId || !canReadSprints) return;

    setBurndownLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/v1/sprints/${nextSprintId}/burndown`);
      const json = await res.json();
      if (!res.ok) {
        const message = json?.error?.message ?? "Không thể tải dữ liệu biểu đồ burndown.";
        setErrorMessage(message);
        toast.error(message);
        return;
      }
      if (json?.data) {
        setBurndownData(json.data);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải biểu đồ burndown.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setBurndownLoading(false);
    }
  }

  function handlePresetClick(nextPreset: AnalyticsPreset) {
    setPreset(nextPreset);
    setErrorMessage(null);
    if (nextPreset !== "custom") {
      void refreshWindowData(nextPreset, customFrom, customTo, includeRemoved);
    }
  }

  function handleApplyCustom(e: React.FormEvent) {
    e.preventDefault();
    void refreshWindowData("custom", customFrom, customTo, includeRemoved);
  }

  function handleProjectSwitch(targetProjectId: string) {
    if (switcherMode === "global-reports") {
      router.push(`/reports?projectId=${encodeURIComponent(targetProjectId)}`);
    } else {
      router.push(`/projects/${encodeURIComponent(targetProjectId)}/reports`);
    }
  }

  return (
    <div className="space-y-6">
      <ReportsFilterToolbar
        projectId={projectId}
        analytics={analytics}
        accessibleProjects={accessibleProjects}
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        isLoading={isLoading}
        errorMessage={errorMessage}
        activeTab={activeTab}
        gamificationEnabled={gamificationEnabled}
        onProjectSwitch={handleProjectSwitch}
        onPresetClick={handlePresetClick}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
        onApplyCustom={handleApplyCustom}
        onTabChange={setActiveTab}
      />

      {/* TAB 1: Overview & Trends */}
      {activeTab === "overview" && (
        <ReportsOverviewTab projectId={projectId} analytics={analytics} />
      )}

      {/* TAB 2: Sprint Analysis (DEC-058, P0-01) */}
      {activeTab === "sprints" && (
        <ReportsSprintsTab
          projectId={projectId}
          sprintReport={sprintReport}
          canReadSprints={canReadSprints}
          selectedSprintIdForBurndown={selectedSprintIdForBurndown}
          burndownData={burndownData}
          burndownLoading={burndownLoading}
          onSelectSprintBurndown={handleSelectSprintBurndown}
        />
      )}

      {/* TAB 3: Member Contribution (DEC-047..050, DEC-052, P0-02, P1-03) */}
      {activeTab === "members" && (
        <ReportsMembersTab
          memberContribution={memberContribution}
          includeRemoved={includeRemoved}
          isLoading={isLoading}
          onToggleIncludeRemoved={(checked) => void refreshMembersOnly(checked)}
        />
      )}

      {/* TAB 4: Planned Effort & Overdue Aging (DEC-048, DEC-052) */}
      {activeTab === "workload" && <ReportsWorkloadTab analytics={analytics} />}

      {/* TAB 5: Sprint Wrapped & Fun Badges */}
      {activeTab === "wrapped" && (
        <ReportsWrappedTab
          projectId={projectId}
          sprints={sprintReport.sprints.map((s) => ({
            id: s.sprintId,
            name: s.name,
            status: s.status as SprintStatus,
          }))}
          initialOverview={initialGamificationOverview}
          initialSprintWrapped={initialSprintWrapped}
        />
      )}

      {/* TAB 6: Weekly Report Generator & Published Board */}
      {activeTab === "weekly" && (
        <WeeklyReportTab
          projectId={projectId}
          projectName={analytics.projectName}
          isAdmin={isAdmin}
          isReadOnly={analytics.isReadOnly}
          initialReports={initialWeeklyReports}
          activeSprintRange={(() => {
            const active = sprintReport.sprints.find((s) => s.status === SprintStatus.ACTIVE);
            return active
              ? {
                  name: active.name,
                  startDateYmd: active.startDate,
                  endDateYmd: active.endDate,
                }
              : null;
          })()}
        />
      )}

      {/* Footer Note */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span></span>
      </div>
    </div>
  );
}

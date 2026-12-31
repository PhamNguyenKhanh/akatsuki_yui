"use client";

import * as React from "react";
import Link from "next/link";
import { ProjectStatus } from "@prisma/client";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  BarChart3,
  CalendarRange,
  Clock,
  Eye,
  FileText,
  Info,
  Layers,
  Loader2,
  Trophy,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { ProjectStatusBadge } from "@/components/shared/status-badge";
import {
  PRESET_LABELS,
  type ReportProjectOption,
  type ReportTab,
} from "@/components/reports/reports-constants";
import { formatHcmDateVi } from "@/lib/timezone";
import type { ProjectAnalyticsDTO } from "@/modules/reports/project-analytics.service";
import type { AnalyticsPreset } from "@/modules/reports/report.schema";

interface ReportsFilterToolbarProps {
  projectId: string;
  analytics: ProjectAnalyticsDTO;
  accessibleProjects: ReportProjectOption[];
  preset: AnalyticsPreset;
  customFrom: string;
  customTo: string;
  isLoading: boolean;
  errorMessage: string | null;
  activeTab: ReportTab;
  gamificationEnabled: boolean;
  onProjectSwitch: (targetProjectId: string) => void;
  onPresetClick: (nextPreset: AnalyticsPreset) => void;
  onCustomFromChange: (value: string) => void;
  onCustomToChange: (value: string) => void;
  onApplyCustom: (e: React.FormEvent) => void;
  onTabChange: (tab: ReportTab) => void;
}

export function ReportsFilterToolbar({
  projectId,
  analytics,
  accessibleProjects,
  preset,
  customFrom,
  customTo,
  isLoading,
  errorMessage,
  activeTab,
  gamificationEnabled,
  onProjectSwitch,
  onPresetClick,
  onCustomFromChange,
  onCustomToChange,
  onApplyCustom,
  onTabChange,
}: ReportsFilterToolbarProps) {
  return (
    <>
      {/* Page Header & Switcher */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Link href="/dashboard" className="hover:text-foreground hover:underline">
              Dashboard
            </Link>
            <span>/</span>
            <Link href={`/projects/${projectId}`} className="hover:text-foreground hover:underline">
              {analytics.projectName}
            </Link>
            <span>/</span>
            <span>Báo cáo &amp; Phân tích</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Báo cáo &amp; Phân tích Project
            </h1>
            <ProjectStatusBadge status={analytics.projectStatus as ProjectStatus} />
            <Badge variant="outline" className="gap-1 text-xs">
              <Eye className="h-3 w-3" />
              Chế độ xem trực tiếp (View-only)
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground"></p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {accessibleProjects.length > 0 && (
            <div className="flex min-w-[260px] flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Chuyển Project báo cáo
              </span>
              <Select value={projectId} onValueChange={onProjectSwitch}>
                <SelectTrigger aria-label="Chọn Project báo cáo">
                  <SelectValue placeholder="Chọn Project" />
                </SelectTrigger>
                <SelectContent>
                  {accessibleProjects.map((proj) => (
                    <SelectItem key={proj.id} value={proj.id}>
                      {proj.name} ({proj.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button asChild variant="outline" size="sm">
            <Link href={`/activity?projectId=${projectId}`}>
              Lịch sử hoạt động
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Archived Project Read-only Notice (DEC-053) */}
      {analytics.isReadOnly && (
        <Alert>
          <Archive className="h-4 w-4" />
          <AlertTitle>Project đang ở trạng thái Đã lưu trữ (Archived · Read-only)</AlertTitle>
          <AlertDescription>
            Bạn đang xem báo cáo lịch sử của Project đã đóng băng. Mọi số liệu được giữ nguyên vẹn
            để đối chiếu.
          </AlertDescription>
        </Alert>
      )}

      {/* Timeframe Controls (DEC-057) */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 pt-5 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <CalendarRange className="h-4 w-4" />
              Khoảng thời gian:
            </span>
            {PRESET_LABELS.map((item) => (
              <Button
                key={item.value}
                type="button"
                size="sm"
                variant={preset === item.value ? "default" : "outline"}
                onClick={() => onPresetClick(item.value)}
                disabled={isLoading}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>
              Kỳ đang xem:{" "}
              <strong className="text-slate-900">
                {formatHcmDateVi(analytics.window.fromYmd)} –{" "}
                {formatHcmDateVi(analytics.window.toYmd)}
              </strong>{" "}
              ({analytics.window.spanDays} ngày)
            </span>
            <Badge variant="secondary">
              {analytics.window.granularity === "week"
                ? "Tự động gộp tuần ISO (> 90 ngày)"
                : "Hiển thị theo ngày"}
            </Badge>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
          </div>
        </CardContent>

        {preset === "custom" && (
          <CardContent className="border-t border-border pt-4">
            <form onSubmit={onApplyCustom} className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label htmlFor="report-from" className="text-xs font-medium text-slate-700">
                  Từ ngày (Asia/Ho_Chi_Minh)
                </label>
                <Input
                  id="report-from"
                  type="date"
                  value={customFrom}
                  onChange={(e) => onCustomFromChange(e.target.value)}
                  className="w-44"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="report-to" className="text-xs font-medium text-slate-700">
                  Đến ngày (Tối đa 365 ngày)
                </label>
                <Input
                  id="report-to"
                  type="date"
                  value={customTo}
                  onChange={(e) => onCustomToChange(e.target.value)}
                  className="w-44"
                  required
                />
              </div>
              <Button type="submit" size="sm" disabled={isLoading}>
                Áp dụng
              </Button>
            </form>
          </CardContent>
        )}
      </Card>

      {analytics.window.wasClampedTo365Days && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Cửa sổ phân tích đã được giới hạn tối đa 365 ngày</AlertTitle>
          <AlertDescription>
            Chế độ &ldquo;Toàn bộ&rdquo; tự động giới hạn trong 365 ngày gần nhất để đảm bảo hiệu
            năng truy vấn.
          </AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Tham số báo cáo không hợp lệ</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* Report Navigation Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b border-border pb-2"
        role="tablist"
        aria-label="Các mục báo cáo Project"
      >
        {(
          [
            { id: "overview", label: "1. Tổng quan & Xu hướng", icon: BarChart3 },
            { id: "sprints", label: "2. Phân tích Sprint", icon: Layers },
            { id: "members", label: "3. Đóng góp Thành viên", icon: Users },
            { id: "workload", label: "4. Khối lượng & Quá hạn", icon: Clock },
            ...(gamificationEnabled
              ? [{ id: "wrapped" as const, label: "5. 🏆 Sprint Wrapped", icon: Trophy }]
              : []),
            {
              id: "weekly" as const,
              label: gamificationEnabled ? "6. 📝 Báo cáo tuần" : "5. 📝 Báo cáo tuần",
              icon: FileText,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              variant={active ? "default" : "ghost"}
              size="sm"
              onClick={() => onTabChange(tab.id)}
              className="gap-1.5"
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </Button>
          );
        })}
      </div>
    </>
  );
}

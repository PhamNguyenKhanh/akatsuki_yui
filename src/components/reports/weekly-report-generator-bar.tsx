"use client";

import * as React from "react";
import { GitBranch, GitPullRequest, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BRANCH_PRESETS,
  type ActiveSprintDateRangeOption,
  type WeeklyDatePresetKind,
} from "@/components/reports/weekly-report-utils";

interface WeeklyReportGeneratorBarProps {
  fromYmd: string;
  toYmd: string;
  baseBranch: string;
  excludePromotionMerges: boolean;
  generating: boolean;
  generateError: string | null;
  activeSprintRange: ActiveSprintDateRangeOption | null;
  onFromYmdChange: (value: string) => void;
  onToYmdChange: (value: string) => void;
  onBaseBranchChange: (value: string) => void;
  onExcludePromotionMergesChange: (checked: boolean) => void;
  onApplyQuickDatePreset: (kind: WeeklyDatePresetKind) => void;
  onGenerate: () => void;
}

export function WeeklyReportGeneratorBar({
  fromYmd,
  toYmd,
  baseBranch,
  excludePromotionMerges,
  generating,
  generateError,
  activeSprintRange,
  onFromYmdChange,
  onToYmdChange,
  onBaseBranchChange,
  onExcludePromotionMergesChange,
  onApplyQuickDatePreset,
  onGenerate,
}: WeeklyReportGeneratorBarProps) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-background/85 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Chọn nhanh kỳ báo cáo:</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => onApplyQuickDatePreset("last7d")}
        >
          7 ngày qua
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => onApplyQuickDatePreset("thisWeek")}
        >
          Tuần này (T2 → nay)
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => onApplyQuickDatePreset("lastWeek")}
        >
          Tuần trước (T2 → CN)
        </Button>
        {activeSprintRange ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => onApplyQuickDatePreset("activeSprint")}
          >
            Sprint đang chạy ({activeSprintRange.name})
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="weekly-from" className="text-xs">
            Từ ngày (HCM)
          </Label>
          <Input
            id="weekly-from"
            type="date"
            value={fromYmd}
            onChange={(e) => onFromYmdChange(e.target.value)}
            disabled={generating}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="weekly-to" className="text-xs">
            Đến ngày (HCM)
          </Label>
          <Input
            id="weekly-to"
            type="date"
            value={toYmd}
            onChange={(e) => onToYmdChange(e.target.value)}
            disabled={generating}
          />
        </div>

        <div className="space-y-1 lg:col-span-2">
          <Label htmlFor="weekly-branch" className="text-xs">
            Nhánh đích trên GitHub (baseBranch)
          </Label>
          <div className="flex flex-wrap items-center gap-1.5">
            {BRANCH_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                type="button"
                size="sm"
                variant={baseBranch === preset.value ? "default" : "outline"}
                className="h-8 px-2.5 text-xs"
                onClick={() => onBaseBranchChange(preset.value)}
                disabled={generating}
              >
                <GitBranch className="mr-1 h-3 w-3" />
                {preset.label}
              </Button>
            ))}
            <Input
              id="weekly-branch"
              value={baseBranch}
              onChange={(e) => onBaseBranchChange(e.target.value)}
              placeholder="Tên nhánh khác..."
              className="h-8 w-36 text-xs"
              disabled={generating}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={excludePromotionMerges}
            onChange={(e) => onExcludePromotionMergesChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-primary"
          />
          <span>
            Tự động ẩn các PR gộp nhánh phát hành nội bộ (vd:{" "}
            <code>function → dev → test → main</code>)
          </span>
        </label>

        <Button
          type="button"
          onClick={onGenerate}
          disabled={generating || !fromYmd || !toYmd}
          className="gap-1.5"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GitPullRequest className="h-4 w-4" />
          )}
          <span>Tổng hợp từ GitHub &amp; DB</span>
        </Button>
      </div>

      {generateError ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {generateError}
        </p>
      ) : null}
    </div>
  );
}

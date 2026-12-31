"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatHcmDateVi } from "@/lib/timezone";
import { formatDailyStandupZaloSummary } from "@/lib/zalo-summary";
import type { DashboardTodayStandupDTO } from "@/modules/standups/standup.service";

interface DailyStandupQuickCardProps {
  standup: DashboardTodayStandupDTO;
}

export function DailyStandupQuickCard({ standup }: DailyStandupQuickCardProps) {
  const router = useRouter();
  const [formOpen, setFormOpen] = React.useState(false);
  const [yesterdaySummary, setYesterdaySummary] = React.useState(
    standup.myEntry?.yesterdaySummary ?? standup.suggestions?.yesterdaySummary ?? ""
  );
  const [todayPlan, setTodayPlan] = React.useState(
    standup.myEntry?.todayPlan ?? standup.suggestions?.todayPlan ?? ""
  );
  const [blockers, setBlockers] = React.useState(standup.myEntry?.blockers ?? "");
  const [submitting, setSubmitting] = React.useState(false);

  const dateLabel = formatHcmDateVi(standup.dateYmd);

  async function handleQuickSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!yesterdaySummary.trim() || !todayPlan.trim()) {
      toast.error("Vui lòng nhập mục 'Hôm qua xong gì' và 'Hôm nay làm gì'.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/v1/projects/${standup.projectId}/standups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          yesterdaySummary: yesterdaySummary.trim(),
          todayPlan: todayPlan.trim(),
          blockers: blockers.trim() || null,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.data) {
        toast.error(payload?.error?.message ?? "Không thể gửi Daily Check-in.");
        return;
      }

      toast.success("🎉 Đã lưu Daily Check-in hôm nay!");
      setFormOpen(false);
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối khi lưu Daily Check-in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-primary" />
            <span>Daily Check-in hôm nay ({dateLabel})</span>
            <Badge variant="secondary">
              {standup.checkedInCount}/{standup.totalActiveMembers} thành viên
            </Badge>
            {standup.blockerCount > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                {standup.blockerCount} Blocker
              </Badge>
            )}
            {standup.hasMyCheckIn && (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Bạn đã check-in
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="mt-0.5">
            {standup.missingMemberNames.length > 0
              ? `Chưa check-in: ${standup.missingMemberNames.slice(0, 5).join(", ")}${
                  standup.missingMemberNames.length > 5
                    ? ` +${standup.missingMemberNames.length - 5}`
                    : ""
                }`
              : "Cả nhóm đã hoàn tất Daily Check-in hôm nay!"}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {standup.canSubmit && (
            <Button
              type="button"
              size="sm"
              variant={standup.hasMyCheckIn ? "outline" : "default"}
              onClick={() => setFormOpen((prev) => !prev)}
            >
              {formOpen
                ? "Đóng form"
                : standup.hasMyCheckIn
                  ? "Sửa check-in"
                  : "⚡ Check-in 30s"}
            </Button>
          )}
          <CopyZaloButton
            label="Copy Zalo"
            getText={() =>
              formatDailyStandupZaloSummary({
                projectName: standup.projectName,
                dateLabel,
                entries: standup.entries.map((entry) => ({
                  memberName: entry.memberName,
                  yesterdaySummary: entry.yesterdaySummary,
                  todayPlan: entry.todayPlan,
                  blockers: entry.blockers,
                  hasBlocker: entry.hasBlocker,
                })),
                missingMemberNames: standup.missingMemberNames,
                standupUrl:
                  typeof window !== "undefined"
                    ? `${window.location.origin}/projects/${standup.projectId}/standup`
                    : undefined,
              })
            }
          />
          <Button asChild size="sm" variant="outline">
            <Link href={`/projects/${standup.projectId}/standup`}>
              <span>Chi tiết</span>
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </CardHeader>

      {formOpen && standup.canSubmit && (
        <CardContent className="border-t border-border pt-4">
          <form onSubmit={handleQuickSubmit} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-standup-yesterday" className="text-xs">
                  Hôm qua xong gì? *
                </Label>
                <Textarea
                  id="quick-standup-yesterday"
                  rows={3}
                  required
                  value={yesterdaySummary}
                  onChange={(e) => setYesterdaySummary(e.target.value)}
                  placeholder="- Hoàn thành Task #..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-standup-today" className="text-xs">
                  Hôm nay làm gì? *
                </Label>
                <Textarea
                  id="quick-standup-today"
                  rows={3}
                  required
                  value={todayPlan}
                  onChange={(e) => setTodayPlan(e.target.value)}
                  placeholder="- Tiếp tục Task #..."
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="quick-standup-blockers" className="text-xs">
                Có đang bị block không? (tùy chọn — sẽ báo realtime cho Leader & Admin)
              </Label>
              <Textarea
                id="quick-standup-blockers"
                rows={2}
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                placeholder="Để trống nếu không bị kẹt..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setFormOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Gửi Check-in</span>
              </Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  );
}

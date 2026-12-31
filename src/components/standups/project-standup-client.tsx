"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { ProjectMemberRoleBadge, ProjectStatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatHcmDateTimeVi, formatHcmDateVi } from "@/lib/timezone";
import { formatDailyStandupZaloSummary } from "@/lib/zalo-summary";
import type { ProjectDailyStandupViewDTO } from "@/modules/standups/standup.service";

interface ProjectStandupClientProps {
  initialData: ProjectDailyStandupViewDTO;
}

export function ProjectStandupClient({ initialData }: ProjectStandupClientProps) {
  const router = useRouter();
  const [dateInput, setDateInput] = React.useState(initialData.dateYmd);

  const initialYesterday =
    initialData.myEntry?.yesterdaySummary ?? initialData.suggestions?.yesterdaySummary ?? "";
  const initialToday =
    initialData.myEntry?.todayPlan ?? initialData.suggestions?.todayPlan ?? "";
  const initialBlockers = initialData.myEntry?.blockers ?? "";

  const [yesterdaySummary, setYesterdaySummary] = React.useState(initialYesterday);
  const [todayPlan, setTodayPlan] = React.useState(initialToday);
  const [blockers, setBlockers] = React.useState(initialBlockers);
  const [submitting, setSubmitting] = React.useState(false);

  function handleDateChange(nextDate: string) {
    setDateInput(nextDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      router.push(`/projects/${initialData.project.id}/standup?date=${nextDate}`);
    }
  }

  function handleApplySuggestions() {
    if (!initialData.suggestions) return;
    setYesterdaySummary(initialData.suggestions.yesterdaySummary);
    setTodayPlan(initialData.suggestions.todayPlan);
    toast.success("Đã điền lại gợi ý từ lịch sử hoạt động 24h qua.");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!yesterdaySummary.trim() || !todayPlan.trim()) {
      toast.error("Vui lòng điền đủ mục 'Hôm qua xong gì' và 'Hôm nay làm gì'.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`/api/v1/projects/${initialData.project.id}/standups`, {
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
        toast.error(payload?.error?.message ?? "Không thể lưu Daily Check-in.");
        return;
      }

      toast.success(
        initialData.myEntry
          ? "Đã cập nhật Daily Check-in hôm nay!"
          : "🎉 Đã gửi Daily Check-in hôm nay!"
      );
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối khi lưu Daily Check-in.");
    } finally {
      setSubmitting(false);
    }
  }

  const totalMembers = initialData.entries.length + initialData.missingMembers.length;
  const dateLabel = formatHcmDateVi(initialData.dateYmd);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
              <ClipboardCheck className="h-6 w-6 text-primary" />
              <span>Daily Check-in · {initialData.project.name}</span>
            </h1>
            <ProjectStatusBadge status={initialData.project.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Standup 30 giây mỗi ngày — tự gợi ý từ TaskHistory & Subtask 24h qua, tổng hợp 1 chạm
            để thả vào Zalo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            <Input
              type="date"
              value={dateInput}
              max={initialData.todayYmd}
              onChange={(e) => handleDateChange(e.target.value)}
              className="h-9 w-[155px]"
              aria-label="Chọn ngày xem Daily Check-in"
            />
          </div>
          {!initialData.isToday && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleDateChange(initialData.todayYmd)}
            >
              Hôm nay
            </Button>
          )}
          <CopyZaloButton
            label="Copy Zalo cả nhóm"
            getText={() =>
              formatDailyStandupZaloSummary({
                projectName: initialData.project.name,
                dateLabel,
                entries: initialData.entries.map((entry) => ({
                  memberName: entry.memberName,
                  yesterdaySummary: entry.yesterdaySummary,
                  todayPlan: entry.todayPlan,
                  blockers: entry.blockers,
                  hasBlocker: entry.hasBlocker,
                })),
                missingMemberNames: initialData.missingMembers.map((m) => m.fullName),
                standupUrl:
                  typeof window !== "undefined" ? window.location.href : undefined,
              })
            }
          />
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${initialData.project.id}`}>
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại Project</span>
            </Link>
          </Button>
        </div>
      </div>

      {initialData.project.isReadOnly && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Project đã lưu trữ (ARCHIVED)</AlertTitle>
          <AlertDescription>
            Bạn chỉ có thể xem lại lịch sử Daily Check-in, không thể gửi bản mới.
          </AlertDescription>
        </Alert>
      )}

      {/* 30-Second Check-in Form (Today only) */}
      {initialData.canSubmit && (
        <Card className="border-primary/30">
          <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <span>
                  {initialData.myEntry
                    ? "✅ Bạn đã Check-in hôm nay (có thể chỉnh sửa)"
                    : `⚡ Check-in nhanh hôm nay (${dateLabel})`}
                </span>
              </CardTitle>
              <CardDescription>
                Hệ thống tự điền gợi ý từ các Task/Subtask bạn cập nhật trong 24h qua. Nếu nhập ô
                Blocker, Leader & Admin sẽ nhận thông báo realtime ngay lập tức.
              </CardDescription>
            </div>
            {initialData.suggestions && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleApplySuggestions}
                className="shrink-0 gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Gợi ý lại 24h</span>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="standup-yesterday">1. Hôm qua xong gì? *</Label>
                  <Textarea
                    id="standup-yesterday"
                    rows={4}
                    required
                    value={yesterdaySummary}
                    onChange={(e) => setYesterdaySummary(e.target.value)}
                    placeholder="- Hoàn thành Task #...&#10;- Fix xong bug..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="standup-today">2. Hôm nay làm gì? *</Label>
                  <Textarea
                    id="standup-today"
                    rows={4}
                    required
                    value={todayPlan}
                    onChange={(e) => setTodayPlan(e.target.value)}
                    placeholder="- Tiếp tục Task #...&#10;- Viết unit test..."
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="standup-blockers" className="flex items-center gap-1.5">
                  <span>3. Có đang bị block / kẹt bug gì không?</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    (Để trống nếu không có — nếu nhập sẽ báo 🚨 tới Leader & Admin)
                  </span>
                </Label>
                <Textarea
                  id="standup-blockers"
                  rows={2}
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  placeholder="Ví dụ: Đang chờ API từ bạn A hoặc kẹt lỗi build..."
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={submitting} className="gap-1.5">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {initialData.myEntry ? "Cập nhật Check-in" : "Gửi Check-in hôm nay"}
                  </span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Team Summary Bar */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Đã Check-in ({dateLabel})</p>
              <p className="mt-1 text-2xl font-bold text-foreground">
                {initialData.entries.length} / {totalMembers}
              </p>
            </div>
            <CheckCircle2 className="h-8 w-8 text-emerald-500/80" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Đang báo bị kẹt (Blocker)</p>
              <p className="mt-1 text-2xl font-bold text-red-600 dark:text-red-400">
                {initialData.blockerCount}
              </p>
            </div>
            <AlertTriangle className="h-8 w-8 text-red-500/80" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Chưa Check-in</p>
              <p className="mt-1 text-2xl font-bold text-muted-foreground">
                {initialData.missingMembers.length}
              </p>
            </div>
            <Users className="h-8 w-8 text-muted-foreground/60" />
          </CardContent>
        </Card>
      </div>

      {/* Team Check-in Feed */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Tổng hợp Check-in của nhóm ({dateLabel})
          </CardTitle>
          {initialData.missingMembers.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>Chưa check-in:</span>
              {initialData.missingMembers.map((m) => (
                <Badge key={m.userId} variant="secondary" className="font-normal">
                  {m.fullName}
                </Badge>
              ))}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {initialData.entries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Chưa có thành viên nào gửi Daily Check-in cho ngày {dateLabel}.
            </div>
          ) : (
            <div className="space-y-3">
              {initialData.entries.map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.hasBlocker
                      ? "rounded-lg border border-red-300 bg-red-50/50 p-4 dark:border-red-800/70 dark:bg-red-950/30"
                      : "rounded-lg border border-border bg-card p-4"
                  }
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{entry.memberName}</span>
                      {entry.memberRole && <ProjectMemberRoleBadge role={entry.memberRole} />}
                      {entry.hasBlocker && (
                        <Badge variant="destructive" className="gap-1">
                          🚨 Đang bị kẹt
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      Cập nhật: {formatHcmDateTimeVi(entry.updatedAt)}
                    </span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-md border border-border/70 bg-background/70 p-3">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Hôm qua xong gì
                      </p>
                      <p className="whitespace-pre-line text-sm text-foreground">
                        {entry.yesterdaySummary}
                      </p>
                    </div>
                    <div className="rounded-md border border-border/70 bg-background/70 p-3">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Hôm nay làm gì
                      </p>
                      <p className="whitespace-pre-line text-sm text-foreground">
                        {entry.todayPlan}
                      </p>
                    </div>
                  </div>

                  {entry.hasBlocker && entry.blockers && (
                    <div className="mt-3 rounded-md border border-red-300/80 bg-red-100/60 p-3 dark:border-red-800/70 dark:bg-red-950/50">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-red-800 dark:text-red-300">
                        🚧 Đang bị block / cần hỗ trợ
                      </p>
                      <p className="whitespace-pre-line text-sm text-red-900 dark:text-red-200">
                        {entry.blockers}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

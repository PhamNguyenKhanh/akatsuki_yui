"use client";

import * as React from "react";
import { CheckCircle2, Clock, HeartHandshake, ListChecks, Sparkles, Trophy } from "lucide-react";
import { BadgesShowcase } from "@/components/gamification/badges-showcase";
import { useGamification } from "@/components/gamification/gamification-provider";
import { UserBadgeTitle } from "@/components/gamification/user-badge-title";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateVi } from "@/lib/timezone";
import { formatSprintWrappedZaloSummary } from "@/lib/zalo-summary";
import { getKudosStickerDefinition } from "@/modules/gamification/gamification.constants";
import type { SprintWrappedDTO } from "@/modules/gamification/gamification.service";

interface SprintWrappedCardProps {
  wrapped: SprintWrappedDTO;
}

export function SprintWrappedCard({ wrapped }: SprintWrappedCardProps) {
  const { enabled } = useGamification();
  if (!enabled) {
    return null;
  }

  const dateRangeText = `${formatHcmDateVi(wrapped.startDate)} → ${formatHcmDateVi(wrapped.endDate)}`;
  const unlockedBadges = wrapped.badges.filter(
    (b) => b.status === "UNLOCKED" && b.winners.length > 0
  );

  function buildZaloText(): string {
    const sprintUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/projects/${wrapped.projectId}/sprints/${wrapped.sprintId}`
        : undefined;

    return formatSprintWrappedZaloSummary({
      projectName: wrapped.projectName,
      sprintName: wrapped.sprintName,
      dateRangeText,
      isFinalized: wrapped.isFinalized,
      completedTasksCount: wrapped.summary.completedTasksCount,
      totalTasksCount: wrapped.summary.totalTasksCount,
      completionRatePercent: wrapped.summary.completionRatePercent,
      completedEstimateHours: wrapped.summary.completedEstimateHours,
      tasksWithEstimateCount: wrapped.summary.tasksWithEstimateCount,
      totalSubtasksCompleted: wrapped.summary.totalSubtasksCompleted,
      kudosCount: wrapped.summary.kudosCount,
      unlockedBadges: unlockedBadges.map((b) => ({
        emoji: b.emoji,
        name: b.name,
        winnerNames: b.winners.map((w) => w.fullName),
        metricSummary: b.winners[0]?.metricSummary ?? "",
      })),
      sprintUrl,
    });
  }

  return (
    <Card className="overflow-hidden border-amber-200/80 bg-gradient-to-br from-amber-50/45 via-card to-indigo-50/30 dark:border-amber-900/50 dark:from-amber-950/20 dark:via-card dark:to-indigo-950/20">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span>Sprint Wrapped — {wrapped.sprintName}</span>
              </CardTitle>
              {wrapped.isFinalized ? (
                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300">
                  🏆 Đã chốt Bảng Vàng
                </Badge>
              ) : (
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="h-3 w-3 text-amber-500" />
                  Xem trước (Đang cập nhật trực tiếp)
                </Badge>
              )}
            </div>
            <CardDescription>
              {wrapped.projectName} · {dateRangeText}
              {wrapped.isFinalized
                ? " · Huy hiệu đã được lưu vĩnh viễn vào hồ sơ thành viên."
                : " · Huy hiệu sẽ tự động chốt và lưu vĩnh viễn khi Sprint hoàn thành."}
            </CardDescription>
          </div>

          <CopyZaloButton
            getText={buildZaloText}
            label="Copy Bảng Vàng gửi Zalo"
            successMessage="Đã sao chép Bảng Vàng Sprint Wrapped chuẩn Zalo!"
            variant="default"
            className="bg-amber-500 text-white hover:bg-amber-600 dark:bg-amber-600 dark:hover:bg-amber-500"
          />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Highlight KPI strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-border/80 bg-background/85 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>Task đã chốt</span>
            </div>
            <p className="mt-1 text-xl font-bold text-foreground">
              {wrapped.summary.completedTasksCount}/{wrapped.summary.totalTasksCount}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Hoàn thành {wrapped.summary.completionRatePercent}% mục tiêu
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-background/85 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-sky-500" />
              <span>Giờ ước lượng đã chốt</span>
            </div>
            <p className="mt-1 text-xl font-bold text-foreground">
              {wrapped.summary.completedEstimateHours}h
            </p>
            <p className="text-[11px] text-muted-foreground">
              Estimate kế hoạch ({wrapped.summary.tasksWithEstimateCount}/
              {wrapped.summary.totalTasksCount} task có ước lượng)
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-background/85 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ListChecks className="h-3.5 w-3.5 text-purple-500" />
              <span>Subtask & Review</span>
            </div>
            <p className="mt-1 text-xl font-bold text-foreground">
              {wrapped.summary.totalSubtasksCompleted}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Subtask xong · {wrapped.summary.totalReviewsCount} lượt Review
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-background/85 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <HeartHandshake className="h-3.5 w-3.5 text-amber-500" />
              <span>Kudos đồng đội</span>
            </div>
            <p className="mt-1 text-xl font-bold text-foreground">{wrapped.summary.kudosCount}</p>
            <p className="text-[11px] text-muted-foreground">
              {unlockedBadges.length}/{wrapped.badges.length} huy hiệu đã mở khóa
            </p>
          </div>
        </div>

        {/* 8 Fun Badges Grid */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              🎖️ Góc Vinh Danh Huy Hiệu Vui (Không chấm điểm xếp hạng)
            </h3>
            <span className="text-xs text-muted-foreground">
              Đồng hạng cùng nhận huy hiệu · Tính từ dữ liệu thật
            </span>
          </div>
          <BadgesShowcase badges={wrapped.badges} />
        </div>

        {/* Sprint Kudos Highlights */}
        {wrapped.kudosHighlights.length > 0 ? (
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-foreground">
              💛 Những lời cảm ơn đáng nhớ trong Sprint
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {wrapped.kudosHighlights.map((item) => {
                const sticker = getKudosStickerDefinition(item.sticker);
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border/70 bg-background/85 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {sticker.emoji} {sticker.label}
                      </span>
                    </div>
                    <p className="mt-1 text-foreground">
                      <span className="font-medium">{item.sender.fullName}</span>
                      <UserBadgeTitle
                        badgeCode={item.sender.equippedBadgeCode}
                        className="ml-0.5"
                      />{" "}
                      → <span className="font-medium">{item.recipient.fullName}</span>
                      <UserBadgeTitle
                        badgeCode={item.recipient.equippedBadgeCode}
                        className="ml-0.5"
                      />
                    </p>
                    {item.message ? (
                      <p className="mt-1 italic text-muted-foreground">“{item.message}”</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

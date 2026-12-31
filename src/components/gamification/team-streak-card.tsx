"use client";

import * as React from "react";
import Link from "next/link";
import { HeartHandshake, Sparkles, Trophy } from "lucide-react";
import { useGamification } from "@/components/gamification/gamification-provider";
import { KudosDialog } from "@/components/gamification/kudos-dialog";
import { StreakPulseBlock } from "@/components/gamification/streak-pulse-block";
import { UserBadgeTitle } from "@/components/gamification/user-badge-title";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import { getKudosStickerDefinition } from "@/modules/gamification/gamification.constants";
import type {
  ProjectGamificationOverviewDTO,
  TeamKudosDTO,
} from "@/modules/gamification/gamification.service";

interface TeamStreakCardProps {
  overview: ProjectGamificationOverviewDTO;
  showBadgesLink?: boolean;
}

export function TeamStreakCard({ overview, showBadgesLink = true }: TeamStreakCardProps) {
  const { enabled } = useGamification();
  const [kudosOpen, setKudosOpen] = React.useState(false);
  const [recentKudos, setRecentKudos] = usePropSyncedState<TeamKudosDTO[]>(overview.recentKudos);
  const [sentTodayCount, setSentTodayCount] = usePropSyncedState<number>(
    overview.kudosSentTodayCount
  );

  if (!enabled) {
    return null;
  }

  const { streak, personalStreak, momentum, badges } = overview;
  const unlockedBadgesCount = badges.filter((b) => b.status === "UNLOCKED").length;

  return (
    <>
      <Card className="overflow-hidden border-amber-200/80 bg-gradient-to-br from-amber-50/50 via-card to-emerald-50/30 dark:border-amber-900/50 dark:from-amber-950/20 dark:via-card dark:to-emerald-950/15">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Nhịp độ nhóm & Động lực (Team Pulse)
              </CardTitle>
              <CardDescription>
                {overview.projectName} · Nghỉ cuối tuần không gãy chuỗi, làm thêm cuối tuần được
                cộng điểm chuỗi!
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {showBadgesLink ? (
                <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                  <Link href={`/projects/${overview.projectId}/reports?tab=wrapped`}>
                    <Trophy className="h-3.5 w-3.5 text-amber-500" />
                    <span>
                      Huy hiệu ({unlockedBadgesCount}/{badges.length})
                    </span>
                  </Link>
                </Button>
              ) : null}
              {overview.canSendKudos ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setKudosOpen(true)}
                  className="h-8 gap-1.5 bg-amber-500 text-xs text-white hover:bg-amber-600 dark:bg-amber-600 dark:hover:bg-amber-500"
                >
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>Gửi Kudos</span>
                </Button>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Team Streak Block */}
            <StreakPulseBlock
              streak={streak}
              title="Chuỗi nhóm"
              recordLabel="Kỷ lục nhóm"
              variant="team"
            />

            {/* Personal Streak Block (Project-scoped) */}
            <StreakPulseBlock
              streak={personalStreak}
              title="Chuỗi của bạn"
              recordLabel="Kỷ lục cá nhân"
              variant="personal"
            />

            {/* Sprint Momentum Block */}
            <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-background/80 p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Sức nóng Sprint (Momentum)
                  </span>
                  <Badge
                    className={cn("gap-1 border-0 text-xs font-semibold", momentum.badgeClass)}
                  >
                    <span aria-hidden="true">{momentum.emoji}</span>
                    <span>{momentum.label}</span>
                  </Badge>
                </div>

                <div className="mt-2.5">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-foreground">
                      {momentum.activeSprintName ?? "Hoạt động 7 ngày gần nhất"}
                    </span>
                    <span className="shrink-0 font-semibold text-foreground">
                      {momentum.activeSprintName
                        ? `${momentum.activeSprintDoneTasks}/${momentum.activeSprintTotalTasks} task (${momentum.progressPercent}%)`
                        : `${momentum.completedLast7Days} task DONE tuần này`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        momentum.barClass
                      )}
                      style={{ width: `${Math.max(6, Math.min(100, momentum.progressPercent))}%` }}
                    />
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-xs text-muted-foreground">
                {momentum.subtitle}{" "}
                {momentum.completedLast7Days > 0 ? (
                  <span className="font-medium text-foreground">
                    ({momentum.completedLast7Days} task chốt trong 7 ngày qua)
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          {/* Recent Kudos Strip */}
          {recentKudos.length > 0 ? (
            <div className="rounded-xl border border-border/70 bg-background/70 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  💛 Kudos cảm ơn mới nhất trong nhóm
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Không xếp hạng · Lan tỏa tinh thần đồng đội
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {recentKudos.slice(0, 4).map((item) => {
                  const sticker = getKudosStickerDefinition(item.sticker);
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-2 text-xs"
                    >
                      <span className="text-base leading-none" aria-hidden="true">
                        {sticker.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-foreground">
                          <span className="font-medium">{item.sender.fullName}</span>
                          <UserBadgeTitle
                            badgeCode={item.sender.equippedBadgeCode}
                            className="ml-0.5"
                          />{" "}
                          <span className="text-muted-foreground">tặng</span>{" "}
                          <span className="font-medium">{item.recipient.fullName}</span>
                          <UserBadgeTitle
                            badgeCode={item.recipient.equippedBadgeCode}
                            className="ml-0.5"
                          />{" "}
                          <Badge variant="outline" className="ml-0.5 px-1.5 py-0 text-[10px]">
                            {sticker.label}
                          </Badge>
                        </p>
                        {item.message ? (
                          <p className="mt-0.5 line-clamp-2 text-[11px] italic text-muted-foreground">
                            “{item.message}”
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <KudosDialog
        open={kudosOpen}
        onOpenChange={setKudosOpen}
        projectId={overview.projectId}
        recipients={overview.kudosRecipients}
        sentTodayCount={sentTodayCount}
        dailyLimit={overview.kudosDailyLimit}
        onKudosSent={(created) => {
          setRecentKudos((prev) => [created, ...prev].slice(0, 8));
          setSentTodayCount((prev) => prev + 1);
        }}
      />
    </>
  );
}

"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { useGamification } from "@/components/gamification/gamification-provider";
import { UserBadgeTitle } from "@/components/gamification/user-badge-title";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ComputedBadgeSlotDTO } from "@/modules/gamification/gamification.engine";

interface BadgesShowcaseProps {
  badges: ComputedBadgeSlotDTO[];
  compact?: boolean;
  className?: string;
}

export function BadgesShowcase({ badges, compact = false, className }: BadgesShowcaseProps) {
  const { enabled } = useGamification();
  if (!enabled) {
    return null;
  }

  return (
    <div
      className={cn(
        "grid gap-3",
        compact
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
        className
      )}
    >
      {badges.map((badge) => {
        const isUnlocked = badge.status === "UNLOCKED" && badge.winners.length > 0;
        const primaryMetric = badge.winners[0]?.metricSummary ?? null;

        return (
          <div
            key={badge.code}
            className={cn(
              "flex flex-col justify-between rounded-xl border p-3.5 transition-all",
              isUnlocked ? badge.accentClass : "border-dashed border-border bg-muted/30 opacity-75"
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn("text-2xl leading-none", !isUnlocked && "grayscale")}
                    aria-hidden="true"
                  >
                    {badge.emoji}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-foreground">{badge.name}</h4>
                  </div>
                </div>
                {!isUnlocked ? (
                  <Badge variant="outline" className="shrink-0 gap-1 text-[10px] font-normal">
                    <Lock className="h-2.5 w-2.5" />
                    Chưa mở
                  </Badge>
                ) : badge.winners.length > 1 ? (
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    Đồng hạng ({badge.winners.length})
                  </Badge>
                ) : null}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {isUnlocked ? badge.description : badge.criteriaHint}
              </p>
            </div>

            <div className="mt-3 border-t border-border/60 pt-2.5">
              {isUnlocked ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1.5">
                    {badge.winners.map((winner) => (
                      <span
                        key={winner.userId}
                        className="inline-flex items-center gap-1 rounded-full bg-background/85 px-2 py-0.5 text-xs font-medium text-foreground shadow-xs ring-1 ring-border/70"
                      >
                        <span>{winner.fullName}</span>
                        <UserBadgeTitle badgeCode={winner.equippedBadgeCode} />
                        {winner.isFormerMember ? (
                          <span className="text-[10px] font-normal text-muted-foreground">
                            (Đã rời)
                          </span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                  {primaryMetric ? (
                    <p className="text-[11px] font-medium text-muted-foreground">{primaryMetric}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-[11px] italic text-muted-foreground">Chưa ai mở khóa</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

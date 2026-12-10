"use client";

import * as React from "react";
import { useGamification } from "@/components/gamification/gamification-provider";
import { getBadgeDefinition } from "@/modules/gamification/gamification.constants";
import { cn } from "@/lib/utils";

interface UserBadgeTitleProps {
  badgeCode?: string | null;
  showLabel?: boolean;
  className?: string;
}

export function UserBadgeTitle({ badgeCode, showLabel = false, className }: UserBadgeTitleProps) {
  const { enabled } = useGamification();
  if (!enabled || !badgeCode) {
    return null;
  }

  const def = getBadgeDefinition(badgeCode);
  if (!def) {
    return null;
  }

  return (
    <span
      title={`Danh hiệu: ${def.emoji} ${def.name}`}
      aria-label={`Danh hiệu ${def.name}`}
      className={cn(
        "inline-flex items-center gap-0.5 align-middle select-none",
        showLabel &&
          "rounded-full border border-border/80 bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground",
        className
      )}
    >
      <span aria-hidden="true">{def.emoji}</span>
      {showLabel ? <span>{def.shortTitle}</span> : null}
    </span>
  );
}

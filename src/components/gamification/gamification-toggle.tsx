"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useGamification } from "@/components/gamification/gamification-provider";

export function GamificationToggle() {
  const { enabled, hydrated, setEnabled } = useGamification();

  function handleToggle() {
    const next = !enabled;
    setEnabled(next);
    toast.info(
      next
        ? "Đã bật chế độ Vui vẻ (Gamification) 🎉"
        : "Đã chuyển sang chế độ Nghiêm túc (ẩn toàn bộ Gamification)."
    );
  }

  return (
    <Button
      type="button"
      variant={enabled ? "secondary" : "ghost"}
      size="sm"
      onClick={handleToggle}
      aria-pressed={enabled}
      title={
        enabled
          ? "Đang bật chế độ Vui vẻ (Gamification) — bấm để chuyển sang chế độ Nghiêm túc khi demo"
          : "Đang ở chế độ Nghiêm túc — bấm để bật lại Gamification"
      }
      className={cn(
        "gap-1.5 text-xs transition-colors",
        !hydrated && "opacity-70",
        enabled
          ? "border border-amber-300/70 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/50"
          : "text-muted-foreground"
      )}
    >
      <Sparkles
        className={cn("h-3.5 w-3.5", enabled ? "text-amber-500" : "text-muted-foreground")}
      />
      <span className="hidden md:inline">{enabled ? "Fun Mode" : "Nghiêm túc"}</span>
    </Button>
  );
}

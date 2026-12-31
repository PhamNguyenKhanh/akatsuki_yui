"use client";

import * as React from "react";
import { TaskStatus } from "@prisma/client";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";

interface TaskNudgeButtonProps {
  taskId: string;
  status: TaskStatus;
  initialCooldownMinutes?: number;
  size?: "sm" | "xs";
  className?: string;
  onNudged?: (cooldownMinutes: number) => void;
}

export function TaskNudgeButton({
  taskId,
  status,
  initialCooldownMinutes = 0,
  size = "sm",
  className,
  onNudged,
}: TaskNudgeButtonProps) {
  const [busy, setBusy] = React.useState(false);
  const [cooldownMinutes, setCooldownMinutes] = usePropSyncedState(initialCooldownMinutes);

  const isCoolingDown = cooldownMinutes > 0;
  const targetHint =
    status === TaskStatus.REVIEW
      ? "Gửi thông báo nhắc nhẹ tới Leader & Admin để duyệt Task này (cooldown 60 phút)"
      : "Gửi thông báo nhắc nhẹ tới các thành viên đang thực hiện Task này (cooldown 60 phút)";

  async function handleNudge(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (busy || isCoolingDown) return;

    setBusy(true);
    try {
      const response = await fetch(`/api/v1/tasks/${taskId}/nudge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.data) {
        const errorMessage =
          payload?.error?.message ?? "Không thể gửi nhắc nhẹ cho Task này.";
        toast.error(errorMessage);
        return;
      }

      const data = payload.data as {
        nudgedCount: number;
        cooldownMinutes: number;
      };
      setCooldownMinutes(data.cooldownMinutes);
      onNudged?.(data.cooldownMinutes);
      toast.success(
        status === TaskStatus.REVIEW
          ? `👋 Đã gửi nhắc duyệt tới ${data.nudgedCount} Leader/Admin!`
          : `👋 Đã gửi nhắc nhẹ tới ${data.nudgedCount} thành viên!`
      );
    } catch {
      toast.error("Lỗi kết nối khi gửi thông báo nhắc nhẹ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={busy || isCoolingDown}
      onClick={handleNudge}
      title={
        isCoolingDown
          ? `Task vừa được nhắc nhẹ. Có thể nhắc lại sau khoảng ${cooldownMinutes} phút.`
          : targetHint
      }
      className={cn(
        "gap-1.5 border-amber-300/80 text-amber-800 hover:bg-amber-50 dark:border-amber-700/70 dark:text-amber-300 dark:hover:bg-amber-950/50",
        size === "xs" ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-xs",
        className
      )}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>
        {isCoolingDown ? `Đã nhắc (${cooldownMinutes}p)` : "👋 Nhắc nhẹ"}
      </span>
    </Button>
  );
}

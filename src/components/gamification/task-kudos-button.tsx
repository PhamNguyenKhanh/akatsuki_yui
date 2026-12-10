"use client";

import * as React from "react";
import { HeartHandshake } from "lucide-react";
import { useGamification } from "@/components/gamification/gamification-provider";
import { KudosDialog } from "@/components/gamification/kudos-dialog";
import { Button } from "@/components/ui/button";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import type { KudosRecipientOptionDTO } from "@/modules/gamification/gamification.service";

interface TaskKudosButtonProps {
  projectId: string;
  taskId: string;
  taskTitle: string;
  recipients: KudosRecipientOptionDTO[];
  defaultRecipientId?: string;
  sentTodayCount: number;
  dailyLimit: number;
}

export function TaskKudosButton({
  projectId,
  taskId,
  taskTitle,
  recipients,
  defaultRecipientId,
  sentTodayCount: initialSentToday,
  dailyLimit,
}: TaskKudosButtonProps) {
  const { enabled } = useGamification();
  const [open, setOpen] = React.useState(false);
  const [sentTodayCount, setSentTodayCount] = usePropSyncedState(initialSentToday);

  if (!enabled || recipients.length === 0) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5 border-amber-300/80 text-amber-700 hover:bg-amber-50 dark:border-amber-800/70 dark:text-amber-300 dark:hover:bg-amber-950/50"
      >
        <HeartHandshake className="h-4 w-4" />
        <span>Gửi Kudos</span>
      </Button>

      <KudosDialog
        open={open}
        onOpenChange={setOpen}
        projectId={projectId}
        taskId={taskId}
        taskTitle={taskTitle}
        recipients={recipients}
        defaultRecipientId={defaultRecipientId}
        sentTodayCount={sentTodayCount}
        dailyLimit={dailyLimit}
        onKudosSent={() => setSentTodayCount((prev) => prev + 1)}
      />
    </>
  );
}

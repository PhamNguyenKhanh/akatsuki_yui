"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HeartHandshake, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { useGamification } from "@/components/gamification/gamification-provider";
import { UserBadgeTitle } from "@/components/gamification/user-badge-title";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import { sendProjectKudosAction } from "@/modules/gamification/gamification.actions";
import {
  KUDOS_DAILY_LIMIT_PER_USER,
  KUDOS_STICKERS,
  type KudosStickerValue,
} from "@/modules/gamification/gamification.constants";
import type {
  KudosRecipientOptionDTO,
  TeamKudosDTO,
} from "@/modules/gamification/gamification.service";

interface KudosDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  recipients: KudosRecipientOptionDTO[];
  defaultRecipientId?: string;
  taskId?: string | null;
  taskTitle?: string | null;
  sentTodayCount?: number;
  dailyLimit?: number;
  onKudosSent?: (created: TeamKudosDTO) => void;
}

export function KudosDialog({
  open,
  onOpenChange,
  projectId,
  recipients,
  defaultRecipientId,
  taskId = null,
  taskTitle = null,
  sentTodayCount = 0,
  dailyLimit = KUDOS_DAILY_LIMIT_PER_USER,
  onKudosSent,
}: KudosDialogProps) {
  const router = useRouter();
  const { celebrate } = useGamification();

  const initialRecipient = defaultRecipientId || recipients[0]?.userId || "";
  const [recipientId, setRecipientId] = usePropSyncedState<string>(initialRecipient);
  const [sticker, setSticker] = React.useState<KudosStickerValue>("TEAM_SUPPORT");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setErrorMessage(null);
    } else {
      setRecipientId(initialRecipient);
      setErrorMessage(null);
    }
    onOpenChange(nextOpen);
  }

  const remainingToday = Math.max(0, dailyLimit - sentTodayCount);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!recipientId) {
      setErrorMessage("Vui lòng chọn đồng đội bạn muốn gửi Kudos.");
      return;
    }

    setSubmitting(true);
    const result = await sendProjectKudosAction(projectId, {
      recipientId,
      taskId: taskId ?? null,
      sticker,
      message: message.trim() || null,
    });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(result.error.message);
      toast.error(result.error.message);
      return;
    }

    onOpenChange(false);
    setMessage("");
    celebrate("kudos_sent");
    onKudosSent?.(result.data);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-amber-500" />
            Gửi Kudos cảm ơn đồng đội
          </DialogTitle>
          <DialogDescription>
            Tặng một sticker cảm ơn nhỏ để tiếp thêm năng lượng cho đồng đội trong nhóm. Hôm nay bạn
            còn{" "}
            <strong>
              {remainingToday}/{dailyLimit}
            </strong>{" "}
            lượt gửi.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {taskTitle ? (
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Gắn kèm Task: <span className="font-medium text-foreground">{taskTitle}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="kudos-recipient">Gửi tới đồng đội *</Label>
            <Select value={recipientId} onValueChange={setRecipientId}>
              <SelectTrigger id="kudos-recipient">
                <SelectValue placeholder="Chọn thành viên trong Project" />
              </SelectTrigger>
              <SelectContent>
                {recipients.map((member) => (
                  <SelectItem key={member.userId} value={member.userId}>
                    <span className="inline-flex items-center gap-1.5">
                      <span>{member.fullName}</span>
                      <UserBadgeTitle badgeCode={member.equippedBadgeCode} />
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Chọn sticker cảm ơn *</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {KUDOS_STICKERS.map((item) => {
                const isSelected = sticker === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setSticker(item.code)}
                    className={cn(
                      "flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors",
                      isSelected
                        ? "border-amber-400 bg-amber-50/80 ring-1 ring-amber-400 dark:border-amber-600 dark:bg-amber-950/40"
                        : "border-border bg-card hover:bg-muted/50"
                    )}
                  >
                    <span className="text-xl leading-none" aria-hidden="true">
                      {item.emoji}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">
                        {item.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="kudos-message">Lời nhắn ngắn (tùy chọn)</Label>
              <span className="text-xs text-muted-foreground">{message.length}/200</span>
            </div>
            <Textarea
              id="kudos-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 200))}
              placeholder="Ví dụ: Cảm ơn bạn đã hỗ trợ debug xuyên trưa giúp mình kịp review!"
              rows={3}
              maxLength={200}
            />
          </div>

          {errorMessage ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={submitting || remainingToday <= 0 || recipients.length === 0}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>Gửi Kudos</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, ExternalLink, Radio, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useWorkspacePresence } from "@/components/presence/workspace-presence-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getUserNotificationsChannel, PUSHER_EVENTS } from "@/lib/pusher-channels";
import { getPusherClient } from "@/lib/pusher-client";
import { sanitizeInternalTargetPath } from "@/lib/safe-url";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import type { PresenceNotificationDTO } from "@/modules/presence/presence.service";

function formatShortTime(isoString: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoString));
}

interface AdminPresenceBellProps {
  userId: string;
  initialUnreadCount?: number;
}

export function AdminPresenceBell({ userId, initialUnreadCount = 0 }: AdminPresenceBellProps) {
  const router = useRouter();
  const { onlineCount } = useWorkspacePresence();
  const [open, setOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = usePropSyncedState<number>(initialUnreadCount);
  const [items, setItems] = React.useState<PresenceNotificationDTO[]>([]);
  const [fetching, setFetching] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const fetchNotifications = React.useCallback(async () => {
    setFetching(true);
    try {
      const response = await fetch("/api/v1/admin/presence/notifications?limit=25", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        data?: { items: PresenceNotificationDTO[]; unreadCount: number };
      };
      if (payload?.data) {
        setItems(payload.data.items);
        setUnreadCount(payload.data.unreadCount);
      }
    } catch {
      // Non-blocking preview fetch
    } finally {
      setFetching(false);
    }
  }, [setUnreadCount]);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  React.useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;

    const channelName = getUserNotificationsChannel(userId);
    const channel = pusher.subscribe(channelName);

    const handlePresenceNotification = (payload: {
      title?: string;
      message?: string;
      targetUrl?: string | null;
    }) => {
      void fetchNotifications();
      if (payload?.title) {
        toast.info(payload.title, {
          description: payload.message || undefined,
          action: payload.targetUrl
            ? {
                label: "Xem",
                onClick: () => {
                  const safeUrl = sanitizeInternalTargetPath(payload.targetUrl);
                  if (safeUrl) router.push(safeUrl);
                },
              }
            : undefined,
        });
      }
    };

    channel.bind(PUSHER_EVENTS.PRESENCE_ONLINE_NOTIFICATION, handlePresenceNotification);

    return () => {
      channel.unbind(PUSHER_EVENTS.PRESENCE_ONLINE_NOTIFICATION, handlePresenceNotification);
    };
  }, [userId, fetchNotifications, router]);

  async function handleItemClick(item: PresenceNotificationDTO) {
    if (!item.isRead) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      await fetch("/api/v1/admin/presence/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: item.id }),
      }).catch(() => undefined);
    }

    setOpen(false);
    const safeUrl = sanitizeInternalTargetPath(item.targetUrl);
    router.push(safeUrl ?? "/admin/presence");
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    try {
      const response = await fetch("/api/v1/admin/presence/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (response.ok) {
        setUnreadCount(0);
        setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
        toast.success("Đã đánh dấu đọc tất cả thông báo trực tuyến.");
      }
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="relative h-9 gap-1.5 px-2.5"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) {
            void fetchNotifications();
          }
        }}
        aria-label="Thông báo trực tuyến"
        title="Thành viên đang trực tuyến & thông báo truy cập"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <Radio className="h-4 w-4 text-emerald-700" />
        <span className="text-xs font-semibold text-foreground">{onlineCount}</span>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-border bg-card shadow-lg sm:w-96">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">Trực tuyến</span>
              <Badge
                variant="outline"
                className="border-emerald-300 bg-emerald-50 text-xs text-emerald-700"
              >
                {onlineCount} online
              </Badge>
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => void fetchNotifications()}
                disabled={fetching}
                aria-label="Làm mới thông báo trực tuyến"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", fetching && "animate-spin")} />
              </Button>
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleMarkAllRead()}
                  disabled={markingAll}
                  className="h-7 px-2 text-xs"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Đọc tất cả</span>
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-96 divide-y divide-border overflow-y-auto">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                Chưa có thông báo trực tuyến nào. (Mỗi thành viên lưu tối đa 5 thông báo gần nhất.)
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleItemClick(item)}
                  className={cn(
                    "flex w-full flex-col gap-1 px-4 py-3 text-left transition hover:bg-slate-50",
                    !item.isRead ? "bg-emerald-50/40" : ""
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "line-clamp-1 text-xs",
                        !item.isRead ? "font-semibold text-slate-900" : "font-medium text-slate-700"
                      )}
                    >
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                    )}
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{item.message}</p>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{formatShortTime(item.createdAt)}</span>
                    <span className="inline-flex items-center gap-0.5 text-slate-600">
                      <span>Xem hoạt động</span>
                      <ExternalLink className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-border p-2 text-center">
            <Link
              href="/admin/presence"
              onClick={() => setOpen(false)}
              className="block rounded-md py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Mở trang Trực tuyến & Hoạt động
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

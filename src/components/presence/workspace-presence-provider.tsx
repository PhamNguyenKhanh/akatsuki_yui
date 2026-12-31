"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import type { Members } from "pusher-js";
import { WORKSPACE_PRESENCE_CHANNEL } from "@/lib/pusher-channels";
import { getPusherClient } from "@/lib/pusher-client";

const PRESENCE_COOLDOWN_MS = 10 * 60 * 1000;

interface WorkspacePresenceContextValue {
  onlineUserIds: ReadonlySet<string>;
  onlineCount: number;
  isUserOnline: (userId: string) => boolean;
}

const WorkspacePresenceContext = React.createContext<WorkspacePresenceContextValue>({
  onlineUserIds: new Set<string>(),
  onlineCount: 0,
  isUserOnline: () => false,
});

export function useWorkspacePresence(): WorkspacePresenceContextValue {
  return React.useContext(WorkspacePresenceContext);
}

interface WorkspacePresenceProviderProps {
  userId: string;
  isAdmin: boolean;
  children: React.ReactNode;
}

function getStorageKey(userId: string): string {
  return `akatsuki_presence_cooldown_until:${userId}`;
}

function readStoredCooldownUntil(userId: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredCooldownUntil(userId: string, timestampMs: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getStorageKey(userId), String(timestampMs));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function WorkspacePresenceProvider({
  userId,
  isAdmin,
  children,
}: WorkspacePresenceProviderProps) {
  const pathname = usePathname();
  const pathnameRef = React.useRef(pathname);
  const inFlightRef = React.useRef(false);
  const cooldownUntilRef = React.useRef<number>(0);

  const [onlineUserIds, setOnlineUserIds] = React.useState<Set<string>>(() => new Set([userId]));

  React.useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // 1. Subscribe to Pusher presence-workspace channel for realtime online tracking (0 DB polling)
  React.useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;

    const channel = pusher.subscribe(WORKSPACE_PRESENCE_CHANNEL);

    const handleSubscribed = (members: Members) => {
      const next = new Set<string>();
      members.each((member: { id: string }) => {
        if (member?.id) {
          next.add(String(member.id));
        }
      });
      next.add(userId);
      setOnlineUserIds(next);
    };

    const handleMemberAdded = (member: { id: string }) => {
      if (!member?.id) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.add(String(member.id));
        return next;
      });
    };

    const handleMemberRemoved = (member: { id: string }) => {
      if (!member?.id) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.delete(String(member.id));
        return next;
      });
    };

    channel.bind("pusher:subscription_succeeded", handleSubscribed);
    channel.bind("pusher:member_added", handleMemberAdded);
    channel.bind("pusher:member_removed", handleMemberRemoved);

    return () => {
      channel.unbind("pusher:subscription_succeeded", handleSubscribed);
      channel.unbind("pusher:member_added", handleMemberAdded);
      channel.unbind("pusher:member_removed", handleMemberRemoved);
      pusher.unsubscribe(WORKSPACE_PRESENCE_CHANNEL);
    };
  }, [userId]);

  // 2. Cooldown ping: fire once on initial page load if cooldown expired;
  //    thereafter ONLY fire on actual user `click` after the 10-minute cooldown expires.
  //    Never triggers on tab focus / visibilitychange.
  const sendPresencePing = React.useCallback(async () => {
    if (inFlightRef.current) return;

    const now = Date.now();
    const storedUntil = readStoredCooldownUntil(userId);
    const effectiveUntil = Math.max(cooldownUntilRef.current, storedUntil);
    if (now < effectiveUntil) {
      cooldownUntilRef.current = effectiveUntil;
      return;
    }

    inFlightRef.current = true;
    const optimisticUntil = now + PRESENCE_COOLDOWN_MS;
    cooldownUntilRef.current = optimisticUntil;
    writeStoredCooldownUntil(userId, optimisticUntil);

    try {
      const response = await fetch("/api/v1/presence/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathnameRef.current || "/dashboard" }),
        keepalive: true,
      });

      if (response.ok) {
        const json = (await response.json().catch(() => null)) as {
          data?: { cooldownEndsAt?: string | null };
        } | null;
        if (json?.data?.cooldownEndsAt) {
          const serverUntil = Date.parse(json.data.cooldownEndsAt);
          if (Number.isFinite(serverUntil) && serverUntil > Date.now()) {
            cooldownUntilRef.current = serverUntil;
            writeStoredCooldownUntil(userId, serverUntil);
          }
        }
      }
    } catch {
      // Non-blocking background ping
    } finally {
      inFlightRef.current = false;
    }
  }, [userId]);

  React.useEffect(() => {
    // Initial web open ping (for Admin this only updates lastSeenAt silently)
    void sendPresencePing();

    if (isAdmin) {
      return;
    }

    // After 10-min cooldown expires, ONLY trigger on explicit click inside the page
    const handleDocumentClick = () => {
      const now = Date.now();
      const storedUntil = readStoredCooldownUntil(userId);
      const effectiveUntil = Math.max(cooldownUntilRef.current, storedUntil);
      if (now >= effectiveUntil) {
        void sendPresencePing();
      }
    };

    document.addEventListener("click", handleDocumentClick, { passive: true });
    return () => {
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [userId, isAdmin, sendPresencePing]);

  const value = React.useMemo<WorkspacePresenceContextValue>(
    () => ({
      onlineUserIds,
      onlineCount: onlineUserIds.size,
      isUserOnline: (targetId: string) => onlineUserIds.has(targetId),
    }),
    [onlineUserIds]
  );

  return (
    <WorkspacePresenceContext.Provider value={value}>{children}</WorkspacePresenceContext.Provider>
  );
}

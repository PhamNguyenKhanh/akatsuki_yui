"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  pickCelebrationMessage,
  type CelebrationKind,
} from "@/modules/gamification/gamification.constants";

const STORAGE_KEY = "akatsuki:gamification:enabled";
const STORAGE_CHANGE_EVENT = "akatsuki:gamification:change";

function subscribeGamificationStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_CHANGE_EVENT, callback);
  };
}

function readStoredGamificationEnabled(defaultEnabled: boolean): boolean {
  if (typeof window === "undefined") return defaultEnabled;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "true") return true;
    if (saved === "false") return false;
  } catch {
    // Ignore private mode / storage errors
  }
  return defaultEnabled;
}

const subscribeNoop = () => () => {};

interface ConfettiPiece {
  id: number;
  leftPercent: number;
  delayMs: number;
  durationMs: number;
  color: string;
  sizePx: number;
  rotateDeg: number;
  driftPx: number;
}

const CONFETTI_COLORS = [
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
  "#f97316",
  "#06b6d4",
] as const;

interface GamificationContextValue {
  enabled: boolean;
  hydrated: boolean;
  setEnabled: (next: boolean) => void;
  toggle: () => void;
  celebrate: (kind: CelebrationKind, customMessage?: string) => void;
}

const GamificationContext = React.createContext<GamificationContextValue>({
  enabled: true,
  hydrated: false,
  setEnabled: () => {},
  toggle: () => {},
  celebrate: () => {},
});

function buildConfettiPieces(seedBase: number): ConfettiPiece[] {
  const pieces: ConfettiPiece[] = [];
  for (let i = 0; i < 36; i += 1) {
    pieces.push({
      id: seedBase + i,
      leftPercent: 5 + ((i * 29 + (seedBase % 17)) % 90),
      delayMs: (i % 9) * 45,
      durationMs: 1400 + (i % 7) * 180,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
      sizePx: 6 + (i % 4) * 2,
      rotateDeg: (i * 47) % 360,
      driftPx: (i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 14),
    });
  }
  return pieces;
}

export function GamificationProvider({
  defaultEnabled = true,
  children,
}: {
  defaultEnabled?: boolean;
  children: React.ReactNode;
}) {
  const enabled = React.useSyncExternalStore(
    subscribeGamificationStorage,
    () => readStoredGamificationEnabled(defaultEnabled),
    () => defaultEnabled
  );
  const hydrated = React.useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const [confettiPieces, setConfettiPieces] = React.useState<ConfettiPiece[]>([]);
  const clearTimerRef = React.useRef<number | null>(null);
  const burstIdRef = React.useRef(1);

  React.useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  const setEnabled = React.useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
    } catch {
      // Ignore storage quota / private mode errors
    }
    if (!next) {
      setConfettiPieces([]);
    }
  }, []);

  const toggle = React.useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

  const celebrate = React.useCallback(
    (kind: CelebrationKind, customMessage?: string) => {
      if (!enabled) {
        return;
      }

      const message = customMessage ?? pickCelebrationMessage(kind);
      toast.success(message, { duration: 4000 });

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion) {
        return;
      }

      const seed = burstIdRef.current * 100;
      burstIdRef.current += 1;
      setConfettiPieces(buildConfettiPieces(seed));

      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
      clearTimerRef.current = window.setTimeout(() => {
        setConfettiPieces([]);
        clearTimerRef.current = null;
      }, 2600);
    },
    [enabled]
  );

  const value = React.useMemo<GamificationContextValue>(
    () => ({
      enabled,
      hydrated,
      setEnabled,
      toggle,
      celebrate,
    }),
    [enabled, hydrated, setEnabled, toggle, celebrate]
  );

  return (
    <GamificationContext.Provider value={value}>
      {children}
      {confettiPieces.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
        >
          {confettiPieces.map((piece) => (
            <span
              key={piece.id}
              className="gamification-confetti-piece"
              style={
                {
                  left: `${piece.leftPercent}%`,
                  width: `${piece.sizePx}px`,
                  height: `${Math.round(piece.sizePx * 1.4)}px`,
                  backgroundColor: piece.color,
                  animationDelay: `${piece.delayMs}ms`,
                  animationDuration: `${piece.durationMs}ms`,
                  "--confetti-drift": `${piece.driftPx}px`,
                  "--confetti-rotate": `${piece.rotateDeg}deg`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </GamificationContext.Provider>
  );
}

export function useGamification(): GamificationContextValue {
  return React.useContext(GamificationContext);
}

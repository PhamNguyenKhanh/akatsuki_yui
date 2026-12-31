"use client";

import * as React from "react";
import { Toaster } from "sonner";
import {
  applyThemeToDocument,
  DEFAULT_THEME_COLOR,
  DEFAULT_THEME_DISABLED,
  DEFAULT_THEME_MODE,
  detectSystemPrefersDark,
  normalizeThemeColor,
  normalizeThemeDisabled,
  normalizeThemeMode,
  resolveEffectiveThemeMode,
  THEME_COLOR_STORAGE_KEY,
  THEME_DISABLED_STORAGE_KEY,
  THEME_MODE_STORAGE_KEY,
  type ResolvedThemeMode,
  type ThemeColor,
  type ThemeMode,
} from "@/lib/theme";

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  color: ThemeColor;
  disabled: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  setColor: (color: ThemeColor) => void;
  setDisabled: (disabled: boolean) => void;
  toggleDisabled: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const themeListeners = new Set<() => void>();

function notifyThemeSubscribers() {
  for (const listener of themeListeners) {
    listener();
  }
}

function subscribeThemeStore(listener: () => void) {
  themeListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === THEME_MODE_STORAGE_KEY ||
      event.key === THEME_COLOR_STORAGE_KEY ||
      event.key === THEME_DISABLED_STORAGE_KEY
    ) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  const mediaQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
  const handleMediaChange = () => {
    listener();
  };
  mediaQuery?.addEventListener?.("change", handleMediaChange);

  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
    mediaQuery?.removeEventListener?.("change", handleMediaChange);
  };
}

function readStoredMode(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (stored) return normalizeThemeMode(stored);
  } catch {
    // Ignore storage access errors
  }
  return normalizeThemeMode(document.documentElement.dataset.mode);
}

function readStoredColor(): ThemeColor {
  try {
    const stored = window.localStorage.getItem(THEME_COLOR_STORAGE_KEY);
    if (stored) return normalizeThemeColor(stored);
  } catch {
    // Ignore storage access errors
  }
  return normalizeThemeColor(document.documentElement.dataset.theme);
}

function readStoredDisabled(): boolean {
  try {
    const stored = window.localStorage.getItem(THEME_DISABLED_STORAGE_KEY);
    if (stored !== null) return normalizeThemeDisabled(stored);
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_THEME_DISABLED;
}

const getServerMode = (): ThemeMode => DEFAULT_THEME_MODE;
const getServerColor = (): ThemeColor => DEFAULT_THEME_COLOR;
const getServerDisabled = (): boolean => DEFAULT_THEME_DISABLED;
const getServerPrefersDark = (): boolean => false;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const mode = React.useSyncExternalStore(subscribeThemeStore, readStoredMode, getServerMode);
  const color = React.useSyncExternalStore(subscribeThemeStore, readStoredColor, getServerColor);
  const disabled = React.useSyncExternalStore(
    subscribeThemeStore,
    readStoredDisabled,
    getServerDisabled
  );
  const prefersDark = React.useSyncExternalStore(
    subscribeThemeStore,
    detectSystemPrefersDark,
    getServerPrefersDark
  );

  const resolvedMode = resolveEffectiveThemeMode(mode, prefersDark);

  React.useEffect(() => {
    applyThemeToDocument(mode, color, document, { disabled, prefersDark });
  }, [mode, color, disabled, prefersDark]);

  const setMode = React.useCallback((nextMode: ThemeMode) => {
    const normalized = normalizeThemeMode(nextMode);
    try {
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write errors
    }
    applyThemeToDocument(normalized, readStoredColor(), document, {
      disabled: readStoredDisabled(),
      prefersDark: detectSystemPrefersDark(),
    });
    notifyThemeSubscribers();
  }, []);

  const toggleMode = React.useCallback(() => {
    const currentResolved = resolveEffectiveThemeMode(readStoredMode(), detectSystemPrefersDark());
    setMode(currentResolved === "dark" ? "light" : "dark");
  }, [setMode]);

  const setColor = React.useCallback((nextColor: ThemeColor) => {
    const normalized = normalizeThemeColor(nextColor);
    try {
      window.localStorage.setItem(THEME_COLOR_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write errors
    }
    applyThemeToDocument(readStoredMode(), normalized, document, {
      disabled: readStoredDisabled(),
      prefersDark: detectSystemPrefersDark(),
    });
    notifyThemeSubscribers();
  }, []);

  const setDisabled = React.useCallback((nextDisabled: boolean) => {
    const normalized = Boolean(nextDisabled);
    try {
      window.localStorage.setItem(THEME_DISABLED_STORAGE_KEY, normalized ? "1" : "0");
    } catch {
      // Ignore storage write errors
    }
    applyThemeToDocument(readStoredMode(), readStoredColor(), document, {
      disabled: normalized,
      prefersDark: detectSystemPrefersDark(),
    });
    notifyThemeSubscribers();
  }, []);

  const toggleDisabled = React.useCallback(() => {
    setDisabled(!readStoredDisabled());
  }, [setDisabled]);

  const value = React.useMemo(
    () => ({
      mode,
      resolvedMode,
      color,
      disabled,
      setMode,
      toggleMode,
      setColor,
      setDisabled,
      toggleDisabled,
    }),
    [
      mode,
      resolvedMode,
      color,
      disabled,
      setMode,
      toggleMode,
      setColor,
      setDisabled,
      toggleDisabled,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <Toaster theme={disabled ? "system" : resolvedMode} richColors position="top-right" />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }
  return context;
}

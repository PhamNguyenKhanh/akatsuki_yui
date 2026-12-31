export const THEME_MODES = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export type ResolvedThemeMode = "light" | "dark";

export const THEME_COLORS = ["gray", "green", "blue", "purple", "pink"] as const;
export type ThemeColor = (typeof THEME_COLORS)[number];

export const THEME_MODE_STORAGE_KEY = "akatsuki-theme-mode";
export const THEME_COLOR_STORAGE_KEY = "akatsuki-theme-color";
export const THEME_DISABLED_STORAGE_KEY = "akatsuki-theme-disabled";

export const DEFAULT_THEME_MODE: ThemeMode = "light";
export const DEFAULT_THEME_COLOR: ThemeColor = "gray";
export const DEFAULT_THEME_DISABLED = false;

export interface ThemeColorOption {
  id: ThemeColor;
  label: string;
  swatchHex: string;
}

export const THEME_COLOR_OPTIONS: readonly ThemeColorOption[] = [
  { id: "green", label: "Xanh lá", swatchHex: "#16a34a" },
  { id: "blue", label: "Xanh dương", swatchHex: "#2563eb" },
  { id: "purple", label: "Tím", swatchHex: "#7c3aed" },
  { id: "pink", label: "Hồng", swatchHex: "#db2777" },
  { id: "gray", label: "Xám", swatchHex: "#475569" },
] as const;

export function normalizeThemeMode(value: unknown): ThemeMode {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "light" || normalized === "dark" || normalized === "system") {
      return normalized;
    }
  }
  return DEFAULT_THEME_MODE;
}

export function normalizeThemeColor(value: unknown): ThemeColor {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if ((THEME_COLORS as readonly string[]).includes(normalized)) {
      return normalized as ThemeColor;
    }
  }
  return DEFAULT_THEME_COLOR;
}

export function normalizeThemeDisabled(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "1" || normalized === "true";
  }
  return DEFAULT_THEME_DISABLED;
}

export function resolveEffectiveThemeMode(
  mode: ThemeMode,
  prefersDark: boolean
): ResolvedThemeMode {
  if (mode === "system") {
    return prefersDark ? "dark" : "light";
  }
  return mode;
}

export function detectSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export interface ApplyThemeOptions {
  disabled?: boolean;
  prefersDark?: boolean;
}

export function applyThemeToDocument(
  mode: ThemeMode,
  color: ThemeColor,
  targetDoc: Document = document,
  options?: ApplyThemeOptions
): void {
  const root = targetDoc.documentElement;
  const meta =
    typeof targetDoc.querySelector === "function"
      ? targetDoc.querySelector('meta[name="color-scheme"]')
      : null;

  if (options?.disabled) {
    delete root.dataset.mode;
    delete root.dataset.theme;
    root.classList.toggle("dark", false);
    root.style.colorScheme = "";
    if (meta) {
      meta.setAttribute("content", "normal");
    }
    return;
  }

  const prefersDark = options?.prefersDark ?? detectSystemPrefersDark();
  const effectiveMode = resolveEffectiveThemeMode(mode, prefersDark);

  root.dataset.mode = effectiveMode;
  root.dataset.theme = color;
  root.classList.toggle("dark", effectiveMode === "dark");
  root.style.colorScheme = effectiveMode;

  if (meta) {
    meta.setAttribute("content", effectiveMode);
  }
}

/**
 * Generates an inline boot script injected into `<head>` so stored theme preferences
 * apply before first paint without causing FOUC or React hydration mismatch.
 */
export function buildThemeInitScript(): string {
  return `(function(){try{var r=document.documentElement;var meta=document.querySelector&&document.querySelector('meta[name="color-scheme"]');var d=localStorage.getItem(${JSON.stringify(THEME_DISABLED_STORAGE_KEY)});if(d==="1"||d==="true"){delete r.dataset.mode;delete r.dataset.theme;r.classList.toggle("dark",false);r.style.colorScheme="";if(meta){meta.setAttribute("content","normal");}return;}var m=localStorage.getItem(${JSON.stringify(THEME_MODE_STORAGE_KEY)});var c=localStorage.getItem(${JSON.stringify(THEME_COLOR_STORAGE_KEY)});var rawMode=(m==="dark"||m==="light"||m==="system")?m:${JSON.stringify(DEFAULT_THEME_MODE)};var prefersDark=typeof window!=="undefined"&&typeof window.matchMedia==="function"&&window.matchMedia("(prefers-color-scheme: dark)").matches;var mode=rawMode==="system"?(prefersDark?"dark":"light"):rawMode;var colors=${JSON.stringify(THEME_COLORS)};var color=colors.indexOf(c)!==-1?c:${JSON.stringify(DEFAULT_THEME_COLOR)};r.dataset.mode=mode;r.dataset.theme=color;r.classList.toggle("dark",mode==="dark");r.style.colorScheme=mode;if(meta){meta.setAttribute("content",mode);}}catch(_e){}})();`;
}

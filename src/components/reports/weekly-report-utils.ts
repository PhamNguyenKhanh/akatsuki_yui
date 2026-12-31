export interface ActiveSprintDateRangeOption {
  name: string;
  startDateYmd: string;
  endDateYmd: string;
}

export type WeeklyDatePresetKind = "last7d" | "thisWeek" | "lastWeek" | "activeSprint";
export type WeeklyFormatTab = "markdown" | "zalo";
export type WeeklySavingAction = "draft" | "publish" | "update" | null;

export const BRANCH_PRESETS = [
  { value: "dev", label: "dev" },
  { value: "function", label: "function" },
  { value: "test", label: "test" },
  { value: "main", label: "main" },
  { value: "ALL", label: "Tất cả nhánh" },
] as const;

export function downloadMarkdownFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function slugifyFilePart(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "project"
  );
}

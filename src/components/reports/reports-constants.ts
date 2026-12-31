import { TaskPriority, TaskStatus } from "@prisma/client";
import type { ProjectStatus } from "@prisma/client";
import type { AnalyticsPreset } from "@/modules/reports/report.schema";

export interface ReportProjectOption {
  id: string;
  name: string;
  status: ProjectStatus;
}

export type ReportTab = "overview" | "sprints" | "members" | "workload" | "wrapped" | "weekly";

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "Đang thực hiện",
  REVIEW: "Chờ Review",
  DONE: "Hoàn thành",
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  TODO: "#94a3b8",
  IN_PROGRESS: "#0284c7",
  REVIEW: "#d97706",
  DONE: "#059669",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  CRITICAL: "Khẩn cấp (Critical)",
  HIGH: "Cao (High)",
  MEDIUM: "Trung bình (Medium)",
  LOW: "Thấp (Low)",
};

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  CRITICAL: "#dc2626",
  HIGH: "#ea580c",
  MEDIUM: "#2563eb",
  LOW: "#64748b",
};

export const PRESET_LABELS: Array<{ value: AnalyticsPreset; label: string }> = [
  { value: "7d", label: "7 ngày" },
  { value: "30d", label: "30 ngày" },
  { value: "90d", label: "90 ngày" },
  { value: "all", label: "Toàn bộ" },
  { value: "custom", label: "Tùy chọn" },
];

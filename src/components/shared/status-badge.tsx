import {
  ProjectMemberRole,
  ProjectStatus,
  SprintStatus,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { ROLES, type RoleName } from "@/modules/authorization/constants";
import type { UserStatus } from "@/types/auth";

const STATUS_BADGE_MAP: Record<
  UserStatus,
  { label: string; variant: "warning" | "success" | "destructive" | "secondary" }
> = {
  PENDING: { label: "Chờ duyệt", variant: "warning" },
  ACTIVE: { label: "Hoạt động", variant: "success" },
  REJECTED: { label: "Đã từ chối", variant: "destructive" },
  SUSPENDED: { label: "Tạm khóa", variant: "secondary" },
};

const ROLE_LABEL_MAP: Record<RoleName, string> = {
  [ROLES.ADMIN]: "Admin",
  [ROLES.INSTRUCTOR]: "Instructor",
  [ROLES.LEADER]: "Leader",
  [ROLES.MEMBER]: "Member",
  [ROLES.REVIEWER]: "Reviewer",
};

export function AccountStatusBadge({ status }: { status: UserStatus }) {
  const config = STATUS_BADGE_MAP[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function RoleBadge({ role }: { role: string }) {
  const label = ROLE_LABEL_MAP[role as RoleName] ?? role;
  const variant =
    role === ROLES.ADMIN
      ? "default"
      : role === ROLES.LEADER || role === ROLES.INSTRUCTOR
        ? "secondary"
        : "outline";
  return <Badge variant={variant}>{label}</Badge>;
}

const PROJECT_STATUS_BADGE_MAP: Record<
  ProjectStatus,
  { label: string; variant: "secondary" | "success" | "outline" }
> = {
  [ProjectStatus.CREATED]: { label: "Mới tạo", variant: "secondary" },
  [ProjectStatus.ACTIVE]: { label: "Đang hoạt động", variant: "success" },
  [ProjectStatus.ARCHIVED]: { label: "Đã lưu trữ", variant: "outline" },
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const config = PROJECT_STATUS_BADGE_MAP[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

const PROJECT_MEMBER_ROLE_BADGE_MAP: Record<
  ProjectMemberRole,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  [ProjectMemberRole.LEADER]: { label: "Leader", variant: "default" },
  [ProjectMemberRole.INSTRUCTOR]: { label: "Instructor", variant: "secondary" },
  [ProjectMemberRole.REVIEWER]: { label: "Reviewer", variant: "secondary" },
  [ProjectMemberRole.MEMBER]: { label: "Member", variant: "outline" },
};

export function ProjectMemberRoleBadge({ role }: { role: ProjectMemberRole }) {
  const config = PROJECT_MEMBER_ROLE_BADGE_MAP[role];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

const TASK_STATUS_BADGE_MAP: Record<TaskStatus, { label: string; className: string }> = {
  [TaskStatus.TODO]: {
    label: "To Do",
    className:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200",
  },
  [TaskStatus.IN_PROGRESS]: {
    label: "In Progress",
    className:
      "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/55 dark:text-sky-300",
  },
  [TaskStatus.REVIEW]: {
    label: "Review",
    className:
      "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/55 dark:text-amber-300",
  },
  [TaskStatus.DONE]: {
    label: "Done",
    className:
      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/55 dark:text-emerald-300",
  },
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const config = TASK_STATUS_BADGE_MAP[status];
  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  );
}

const TASK_PRIORITY_BADGE_MAP: Record<TaskPriority, { label: string; className: string }> = {
  [TaskPriority.LOW]: {
    label: "Low",
    className:
      "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300",
  },
  [TaskPriority.MEDIUM]: {
    label: "Medium",
    className:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/55 dark:text-blue-300",
  },
  [TaskPriority.HIGH]: {
    label: "High",
    className:
      "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-800/70 dark:bg-orange-950/55 dark:text-orange-300",
  },
  [TaskPriority.CRITICAL]: {
    label: "Critical",
    className:
      "border-red-300 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/55 dark:text-red-300",
  },
};

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const config = TASK_PRIORITY_BADGE_MAP[priority];
  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  );
}

const SPRINT_STATUS_BADGE_MAP: Record<SprintStatus, { label: string; className: string }> = {
  [SprintStatus.PLANNED]: {
    label: "Lên kế hoạch (Planned)",
    className:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200",
  },
  [SprintStatus.ACTIVE]: {
    label: "Đang chạy (Active)",
    className:
      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/55 dark:text-emerald-300",
  },
  [SprintStatus.COMPLETED]: {
    label: "Đã hoàn thành",
    className:
      "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/55 dark:text-sky-300",
  },
  [SprintStatus.CANCELLED]: {
    label: "Đã hủy",
    className:
      "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300",
  },
};

export function SprintStatusBadge({ status }: { status: SprintStatus }) {
  const config = SPRINT_STATUS_BADGE_MAP[status];
  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  );
}

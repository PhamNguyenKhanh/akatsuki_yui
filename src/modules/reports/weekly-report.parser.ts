import { formatHcmDateVi } from "@/lib/timezone";

export const CONVENTIONAL_PR_GROUP_KEYS = [
  "feat",
  "fix",
  "refactor_perf",
  "docs_test_ops",
  "other",
] as const;

export type ConventionalPrGroupKey = (typeof CONVENTIONAL_PR_GROUP_KEYS)[number];

export const CONVENTIONAL_PR_GROUP_META: Record<
  ConventionalPrGroupKey,
  { emoji: string; label: string; shortLabel: string }
> = {
  feat: {
    emoji: "✨",
    label: "Tính năng mới (feat)",
    shortLabel: "Tính năng mới",
  },
  fix: {
    emoji: "🐛",
    label: "Sửa lỗi (fix)",
    shortLabel: "Sửa lỗi",
  },
  refactor_perf: {
    emoji: "♻️",
    label: "Tối ưu & Tái cấu trúc (refactor / perf)",
    shortLabel: "Tối ưu & Refactor",
  },
  docs_test_ops: {
    emoji: "📝",
    label: "Tài liệu, Kiểm thử & Hạ tầng (docs / test / ci / chore)",
    shortLabel: "Tài liệu & Kiểm thử",
  },
  other: {
    emoji: "📦",
    label: "Khác (other)",
    shortLabel: "Khác",
  },
};

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
}

const SAFE_REPO_SEGMENT = /^[A-Za-z0-9_.-]{1,100}$/;

/**
 * Parses `owner/repo` safely from an HTTPS or SSH GitHub repository URL.
 * Supports trailing `.git`, trailing slashes, and sub-paths like `/tree/main`.
 */
export function parseGitHubRepoUrl(rawUrl: string | null | undefined): ParsedGitHubRepo | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let owner = "";
  let repo = "";

  const sshMatch = trimmed.match(/^git@github\.com:([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  if (sshMatch) {
    owner = sshMatch[1] ?? "";
    repo = sshMatch[2] ?? "";
  } else {
    try {
      const url = new URL(trimmed);
      const hostname = url.hostname.toLowerCase();
      if (hostname !== "github.com" && hostname !== "www.github.com") {
        return null;
      }
      const segments = url.pathname
        .split("/")
        .map((s) => s.trim())
        .filter(Boolean);
      if (segments.length < 2) {
        return null;
      }
      owner = segments[0] ?? "";
      repo = (segments[1] ?? "").replace(/\.git$/i, "");
    } catch {
      return null;
    }
  }

  if (
    !owner ||
    !repo ||
    owner === "." ||
    owner === ".." ||
    repo === "." ||
    repo === ".." ||
    !SAFE_REPO_SEGMENT.test(owner) ||
    !SAFE_REPO_SEGMENT.test(repo)
  ) {
    return null;
  }

  return { owner, repo };
}

const CONVENTIONAL_PREFIX_REGEX =
  /^\s*(feat|fix|refactor|perf|docs|test|ci|build|chore|style|revert)(?:\([^)\r\n]{1,60}\))?!?\s*:\s*(.+)$/i;

export function classifyConventionalPrTitle(title: string): {
  group: ConventionalPrGroupKey;
  prefix: string | null;
  cleanSubject: string;
} {
  const trimmed = title.trim();
  const match = trimmed.match(CONVENTIONAL_PREFIX_REGEX);
  if (!match) {
    return {
      group: "other",
      prefix: null,
      cleanSubject: trimmed,
    };
  }

  const rawPrefix = (match[1] ?? "").toLowerCase();
  const cleanSubject = (match[2] ?? "").trim() || trimmed;

  switch (rawPrefix) {
    case "feat":
      return { group: "feat", prefix: rawPrefix, cleanSubject };
    case "fix":
      return { group: "fix", prefix: rawPrefix, cleanSubject };
    case "refactor":
    case "perf":
      return { group: "refactor_perf", prefix: rawPrefix, cleanSubject };
    case "docs":
    case "test":
    case "ci":
    case "build":
    case "chore":
    case "style":
      return { group: "docs_test_ops", prefix: rawPrefix, cleanSubject };
    default:
      return { group: "other", prefix: rawPrefix, cleanSubject };
  }
}

const INTEGRATION_BRANCH_SET = new Set([
  "dev",
  "develop",
  "development",
  "function",
  "test",
  "testing",
  "staging",
  "main",
  "master",
  "hotfix",
  "release",
]);

/**
 * Identifies internal branch-promotion PRs (e.g. `function -> dev`, `dev -> test`, `test -> main`,
 * or auto-generated `Merge branch ...` / `Merge pull request ...` titles).
 */
export function isInternalPromotionMergePr(input: {
  title: string;
  headRef?: string | null;
  baseRef?: string | null;
}): boolean {
  const title = input.title.trim();
  if (/^Merge (?:branch|pull request|remote-tracking branch)\b/i.test(title)) {
    return true;
  }

  const head = input.headRef?.trim().toLowerCase() ?? "";
  const base = input.baseRef?.trim().toLowerCase() ?? "";
  if (head && base && INTEGRATION_BRANCH_SET.has(head) && INTEGRATION_BRANCH_SET.has(base)) {
    return true;
  }

  return false;
}

export interface WeeklyReportGitHubPrItem {
  number: number;
  title: string;
  authorLogin: string;
  htmlUrl: string;
  mergedAt: string;
  mergedDateVi: string;
  baseBranch: string;
  headBranch: string;
  group: ConventionalPrGroupKey;
}

export interface WeeklyReportTaskItem {
  id: string;
  code: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  assigneeNames: string[];
  deadlineYmd: string;
  completedAtIso: string | null;
  estimateHours: number | null;
  subtaskTotal: number;
  subtaskCompleted: number;
  isOverdue: boolean;
  blockedByCount: number;
  progressNoteSnippet: string | null;
}

export type WeeklyReportGitHubStatusCode =
  "OK" | "NO_TOKEN" | "NO_REPO_URL" | "INVALID_REPO_URL" | "API_ERROR" | "RATE_LIMITED" | "TIMEOUT";

export interface WeeklyReportPayloadDTO {
  projectName: string;
  repositoryUrl: string | null;
  parsedRepo: ParsedGitHubRepo | null;
  fromYmd: string;
  toYmd: string;
  baseBranch: string;
  excludePromotionMerges: boolean;
  generatedAtIso: string;
  activeSprint: {
    id: string;
    name: string;
    doneCount: number;
    totalCount: number;
    progressPercent: number;
  } | null;
  github: {
    status: WeeklyReportGitHubStatusCode;
    notice: string | null;
    totalMergedCount: number;
    excludedPromotionCount: number;
    groups: Record<ConventionalPrGroupKey, WeeklyReportGitHubPrItem[]>;
  };
  tasks: {
    completedInWindow: WeeklyReportTaskItem[];
    inProgressOrReview: WeeklyReportTaskItem[];
    blockersAndOverdue: WeeklyReportTaskItem[];
    nextWeekSuggestions: WeeklyReportTaskItem[];
    stats: {
      completedCount: number;
      completedPlannedEstimateHours: number;
      completedWithEstimateCount: number;
      inProgressCount: number;
      reviewCount: number;
      overdueCount: number;
      blockedCount: number;
    };
  };
}

function formatAssigneesText(names: string[]): string {
  return names.length > 0 ? names.join(", ") : "Chưa phân công";
}

export function buildDefaultWeeklyReportTitle(fromYmd: string, toYmd: string): string {
  return `Báo cáo tiến độ tuần (${formatHcmDateVi(fromYmd)} – ${formatHcmDateVi(toYmd)})`;
}

export function formatWeeklyReportMarkdown(payload: WeeklyReportPayloadDTO): string {
  const fromVi = formatHcmDateVi(payload.fromYmd);
  const toVi = formatHcmDateVi(payload.toYmd);
  const branchLabel =
    payload.baseBranch === "ALL" ? "Tất cả các nhánh" : `\`${payload.baseBranch}\``;
  const { stats } = payload.tasks;

  const lines: string[] = [
    `# BÁO CÁO TIẾN ĐỘ TUẦN — ${payload.projectName}`,
    "",
    `- **Kỳ báo cáo:** ${fromVi} – ${toVi} (Múi giờ \`Asia/Ho_Chi_Minh\`)`,
    ...(payload.activeSprint
      ? [
          `- **Sprint hiện tại:** ${payload.activeSprint.name} — Hoàn thành ${payload.activeSprint.doneCount}/${payload.activeSprint.totalCount} Task (${payload.activeSprint.progressPercent}%)`,
        ]
      : []),
    ...(payload.parsedRepo
      ? [
          `- **GitHub Repository:** [${payload.parsedRepo.owner}/${payload.parsedRepo.repo}](https://github.com/${payload.parsedRepo.owner}/${payload.parsedRepo.repo}) (Nhánh đối chiếu: ${branchLabel})`,
        ]
      : []),
    "",
    "## 1. Tổng quan chỉ số trong tuần",
    `- **Task hoàn thành (DONE):** ${stats.completedCount} Task`,
    `- **Khối lượng ước lượng kế hoạch đã chốt:** ${stats.completedPlannedEstimateHours}h *(tính trên ${stats.completedWithEstimateCount}/${stats.completedCount} Task có ước lượng kế hoạch — DEC-048)*`,
    `- **Task đang triển khai / chờ Review:** ${stats.inProgressCount} Đang làm · ${stats.reviewCount} Chờ Review`,
    `- **Pull Requests đã Merge trên GitHub:** ${payload.github.totalMergedCount} PR`,
    "",
    "## 2. Kết quả thực hiện Task trên hệ thống",
    "",
    `### 2.1. Đã hoàn thành trong kỳ (${payload.tasks.completedInWindow.length})`,
  ];

  if (payload.tasks.completedInWindow.length === 0) {
    lines.push("- *(Chưa có Task nào chuyển sang trạng thái DONE trong khoảng ngày này)*");
  } else {
    for (const t of payload.tasks.completedInWindow) {
      const est = t.estimateHours !== null ? ` · Estimate: ${t.estimateHours}h` : "";
      lines.push(
        `- **[${t.code}]** ${t.title} — *Phụ trách:* ${formatAssigneesText(t.assigneeNames)}${est}`
      );
    }
  }

  lines.push("");
  lines.push(
    `### 2.2. Đang thực hiện & Chờ nghiệm thu (${payload.tasks.inProgressOrReview.length})`
  );

  if (payload.tasks.inProgressOrReview.length === 0) {
    lines.push("- *(Hiện không có Task nào ở trạng thái IN_PROGRESS hoặc REVIEW)*");
  } else {
    for (const t of payload.tasks.inProgressOrReview) {
      const statusVi = t.status === "REVIEW" ? "Chờ Review" : "Đang làm";
      const subText =
        t.subtaskTotal > 0 ? ` · Subtask: ${t.subtaskCompleted}/${t.subtaskTotal}` : "";
      const noteText = t.progressNoteSnippet ? ` — *Ghi chú:* ${t.progressNoteSnippet}` : "";
      lines.push(
        `- **[${t.code}]** ${t.title} (*${statusVi}* · Hạn: ${formatHcmDateVi(t.deadlineYmd)}${subText}) — *Phụ trách:* ${formatAssigneesText(t.assigneeNames)}${noteText}`
      );
    }
  }

  lines.push("");
  lines.push(
    `## 3. Tổng hợp đóng góp mã nguồn trên GitHub (${payload.github.totalMergedCount} PR đã Merge)`
  );

  if (payload.github.notice) {
    lines.push(`> *Lưu ý dữ liệu GitHub:* ${payload.github.notice}`);
    lines.push("");
  }

  if (payload.github.totalMergedCount === 0) {
    lines.push("- *(Không ghi nhận Pull Request đã merge nào trong kỳ báo cáo)*");
  } else {
    for (const groupKey of CONVENTIONAL_PR_GROUP_KEYS) {
      const items = payload.github.groups[groupKey] ?? [];
      if (items.length === 0) continue;
      const meta = CONVENTIONAL_PR_GROUP_META[groupKey];
      lines.push("");
      lines.push(`### ${meta.emoji} ${meta.label} (${items.length})`);
      for (const pr of items) {
        lines.push(
          `- [#${pr.number}](${pr.htmlUrl}) ${pr.title} *(@${pr.authorLogin} · ${pr.mergedDateVi})*`
        );
      }
    }
  }

  lines.push("");
  lines.push("## 4. Khó khăn, Rủi ro & Task tồn đọng");
  if (payload.tasks.blockersAndOverdue.length === 0) {
    lines.push("- Chưa ghi nhận Task quá hạn hoặc bị chặn phụ thuộc nghiêm trọng trong tuần.");
  } else {
    for (const t of payload.tasks.blockersAndOverdue) {
      const flags: string[] = [];
      if (t.isOverdue) flags.push(`Quá hạn từ ${formatHcmDateVi(t.deadlineYmd)}`);
      if (t.blockedByCount > 0) flags.push(`Đang chờ ${t.blockedByCount} Task tiền điều kiện`);
      lines.push(
        `- **[${t.code}]** ${t.title} (*${flags.join(", ")}*) — *Phụ trách:* ${formatAssigneesText(t.assigneeNames)}`
      );
    }
  }

  lines.push("");
  lines.push("## 5. Kế hoạch trọng tâm tuần tới");
  if (payload.tasks.nextWeekSuggestions.length === 0) {
    lines.push("- Tiếp tục rà soát Backlog và lập kế hoạch cho các hạng mục Sprint tiếp theo.");
  } else {
    for (const t of payload.tasks.nextWeekSuggestions) {
      lines.push(
        `- **[${t.code}]** ${t.title} *(Hạn dự kiến: ${formatHcmDateVi(t.deadlineYmd)} · Phụ trách: ${formatAssigneesText(t.assigneeNames)})*`
      );
    }
  }

  return lines.join("\n");
}

export function formatWeeklyReportZalo(payload: WeeklyReportPayloadDTO): string {
  const fromVi = formatHcmDateVi(payload.fromYmd);
  const toVi = formatHcmDateVi(payload.toYmd);
  const { stats } = payload.tasks;

  const lines: string[] = [
    `📝 [BÁO CÁO TIẾN ĐỘ TUẦN] ${payload.projectName}`,
    `🗓️ Kỳ báo cáo: ${fromVi} – ${toVi}`,
    ...(payload.activeSprint
      ? [
          `🏃 Sprint: ${payload.activeSprint.name} (${payload.activeSprint.doneCount}/${payload.activeSprint.totalCount} Task — ${payload.activeSprint.progressPercent}%)`,
        ]
      : []),
    `📊 Tổng quan: ✅ ${stats.completedCount} Task DONE (${stats.completedPlannedEstimateHours}h estimate kế hoạch) | 🔄 ${stats.inProgressCount} Đang làm | 👀 ${stats.reviewCount} Chờ Review | 🔀 ${payload.github.totalMergedCount} GitHub PRs`,
  ];

  if (payload.tasks.completedInWindow.length > 0) {
    lines.push("");
    lines.push(`✅ ĐÃ HOÀN THÀNH (${payload.tasks.completedInWindow.length}):`);
    for (const t of payload.tasks.completedInWindow.slice(0, 12)) {
      lines.push(`• [${t.code}] ${t.title} (${formatAssigneesText(t.assigneeNames)})`);
    }
    if (payload.tasks.completedInWindow.length > 12) {
      lines.push(`• (+${payload.tasks.completedInWindow.length - 12} Task khác)`);
    }
  }

  if (payload.github.totalMergedCount > 0) {
    lines.push("");
    lines.push(
      `🔀 GITHUB PR ĐÃ MERGE (${payload.github.totalMergedCount} PR · nhánh ${payload.baseBranch}):`
    );
    for (const groupKey of CONVENTIONAL_PR_GROUP_KEYS) {
      const items = payload.github.groups[groupKey] ?? [];
      if (items.length === 0) continue;
      const meta = CONVENTIONAL_PR_GROUP_META[groupKey];
      lines.push(`${meta.emoji} ${meta.shortLabel} (${items.length}):`);
      for (const pr of items.slice(0, 6)) {
        lines.push(`  - #${pr.number} ${pr.title} (@${pr.authorLogin})`);
      }
      if (items.length > 6) {
        lines.push(`  - (+${items.length - 6} PR khác)`);
      }
    }
  } else if (payload.github.notice) {
    lines.push(`ℹ️ GitHub: ${payload.github.notice}`);
  }

  if (payload.tasks.blockersAndOverdue.length > 0) {
    lines.push("");
    lines.push(`⚠️ VƯỚNG MẮC / CẦN LƯU Ý (${payload.tasks.blockersAndOverdue.length}):`);
    for (const t of payload.tasks.blockersAndOverdue.slice(0, 5)) {
      lines.push(
        `• [${t.code}] ${t.title} (Hạn ${formatHcmDateVi(t.deadlineYmd)} — ${formatAssigneesText(t.assigneeNames)})`
      );
    }
  }

  if (payload.tasks.nextWeekSuggestions.length > 0) {
    lines.push("");
    lines.push("🎯 KẾ HOẠCH TUẦN TỚI:");
    for (const t of payload.tasks.nextWeekSuggestions.slice(0, 8)) {
      lines.push(
        `• [${t.code}] ${t.title} (Hạn ${formatHcmDateVi(t.deadlineYmd)} — ${formatAssigneesText(t.assigneeNames)})`
      );
    }
  }

  return lines.join("\n");
}

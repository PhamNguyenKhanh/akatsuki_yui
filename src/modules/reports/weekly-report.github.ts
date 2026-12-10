import "server-only";
import { getGitHubTokenFromEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { formatHcmDateVi, formatHcmYmd } from "@/lib/timezone";
import {
  classifyConventionalPrTitle,
  isInternalPromotionMergePr,
  parseGitHubRepoUrl,
  type ConventionalPrGroupKey,
  type ParsedGitHubRepo,
  type WeeklyReportGitHubPrItem,
  type WeeklyReportGitHubStatusCode,
} from "@/modules/reports/weekly-report.parser";

const GITHUB_API_TIMEOUT_MS = 8000;
const GITHUB_MAX_PAGES = 2;
const GITHUB_PER_PAGE = 100;

interface RawGitHubPullRequest {
  number?: unknown;
  title?: unknown;
  html_url?: unknown;
  merged_at?: unknown;
  updated_at?: unknown;
  user?: {
    login?: unknown;
  } | null;
  base?: {
    ref?: unknown;
  } | null;
  head?: {
    ref?: unknown;
  } | null;
}

export interface FetchWeeklyGitHubPrsInput {
  repositoryUrl: string | null | undefined;
  fromUtc: Date;
  toUtc: Date;
  baseBranch: string;
  excludePromotionMerges: boolean;
  githubToken?: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface FetchWeeklyGitHubPrsResult {
  parsedRepo: ParsedGitHubRepo | null;
  status: WeeklyReportGitHubStatusCode;
  notice: string | null;
  totalMergedCount: number;
  excludedPromotionCount: number;
  groups: Record<ConventionalPrGroupKey, WeeklyReportGitHubPrItem[]>;
}

function createEmptyGroups(): Record<ConventionalPrGroupKey, WeeklyReportGitHubPrItem[]> {
  return {
    feat: [],
    fix: [],
    refactor_perf: [],
    docs_test_ops: [],
    other: [],
  };
}

export async function fetchWeeklyGitHubPullRequests(
  input: FetchWeeklyGitHubPrsInput
): Promise<FetchWeeklyGitHubPrsResult> {
  const emptyGroups = createEmptyGroups();

  if (!input.repositoryUrl || input.repositoryUrl.trim().length === 0) {
    return {
      parsedRepo: null,
      status: "NO_REPO_URL",
      notice:
        "Project chưa cấu hình đường dẫn GitHub Repository — chỉ tổng hợp phần Task từ hệ thống.",
      totalMergedCount: 0,
      excludedPromotionCount: 0,
      groups: emptyGroups,
    };
  }

  const parsedRepo = parseGitHubRepoUrl(input.repositoryUrl);
  if (!parsedRepo) {
    return {
      parsedRepo: null,
      status: "INVALID_REPO_URL",
      notice:
        "Đường dẫn Repository của Project không phải định dạng GitHub hợp lệ (https://github.com/owner/repo).",
      totalMergedCount: 0,
      excludedPromotionCount: 0,
      groups: emptyGroups,
    };
  }

  const token =
    "githubToken" in input ? input.githubToken?.trim() || undefined : getGitHubTokenFromEnv();

  if (!token) {
    return {
      parsedRepo,
      status: "NO_TOKEN",
      notice:
        "Server chưa cấu hình biến môi trường GITHUB_TOKEN — báo cáo vẫn tổng hợp đầy đủ phần Task từ hệ thống.",
      totalMergedCount: 0,
      excludedPromotionCount: 0,
      groups: emptyGroups,
    };
  }

  const fetchFn = input.fetchImpl ?? fetch;
  const timeoutMs = input.timeoutMs ?? GITHUB_API_TIMEOUT_MS;
  const seenPrNumbers = new Set<number>();
  const collected: WeeklyReportGitHubPrItem[] = [];
  let excludedPromotionCount = 0;

  for (let page = 1; page <= GITHUB_MAX_PAGES; page += 1) {
    const params = new URLSearchParams({
      state: "closed",
      sort: "updated",
      direction: "desc",
      per_page: String(GITHUB_PER_PAGE),
      page: String(page),
    });

    if (input.baseBranch && input.baseBranch !== "ALL") {
      params.set("base", input.baseBranch);
    }

    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
      parsedRepo.owner
    )}/${encodeURIComponent(parsedRepo.repo)}/pulls?${params.toString()}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetchFn(apiUrl, {
        method: "GET",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "Akatsuki-Yui-Weekly-Report/1.0",
        },
        cache: "no-store",
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      const isAbort =
        error instanceof Error &&
        (error.name === "AbortError" || error.message.toLowerCase().includes("abort"));

      logger.warn("GitHub API fetch failed during weekly report generation", {
        owner: parsedRepo.owner,
        repo: parsedRepo.repo,
        isAbort,
        errorMessage: error instanceof Error ? error.message : String(error),
      });

      return {
        parsedRepo,
        status: isAbort ? "TIMEOUT" : "API_ERROR",
        notice: isAbort
          ? "Kết nối GitHub API vượt quá thời gian chờ (8 giây). Báo cáo tạm thời hiển thị phần dữ liệu Task từ hệ thống."
          : "Không thể kết nối tới GitHub API lúc này. Báo cáo vẫn hiển thị đầy đủ dữ liệu Task từ hệ thống.",
        totalMergedCount: 0,
        excludedPromotionCount: 0,
        groups: emptyGroups,
      };
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const rateRemaining = response.headers.get("x-ratelimit-remaining");
      const status = response.status;

      logger.warn("GitHub API returned non-OK response for weekly report", {
        owner: parsedRepo.owner,
        repo: parsedRepo.repo,
        status,
        rateRemaining,
      });

      if (status === 429 || (status === 403 && rateRemaining === "0")) {
        return {
          parsedRepo,
          status: "RATE_LIMITED",
          notice:
            "Đã chạm giới hạn Rate Limit của GitHub API. Vui lòng đợi ít phút trước khi tổng hợp lại phần PR.",
          totalMergedCount: 0,
          excludedPromotionCount: 0,
          groups: emptyGroups,
        };
      }

      if (status === 401) {
        return {
          parsedRepo,
          status: "API_ERROR",
          notice:
            "GITHUB_TOKEN trên server không hợp lệ hoặc đã hết hạn (HTTP 401). Vui lòng kiểm tra lại Fine-grained PAT.",
          totalMergedCount: 0,
          excludedPromotionCount: 0,
          groups: emptyGroups,
        };
      }

      if (status === 403) {
        return {
          parsedRepo,
          status: "API_ERROR",
          notice:
            "GITHUB_TOKEN chưa được cấp quyền 'Pull requests: Read' cho repository này (HTTP 403).",
          totalMergedCount: 0,
          excludedPromotionCount: 0,
          groups: emptyGroups,
        };
      }

      if (status === 404) {
        return {
          parsedRepo,
          status: "API_ERROR",
          notice: `Không tìm thấy repository ${parsedRepo.owner}/${parsedRepo.repo} hoặc GITHUB_TOKEN chưa có quyền đọc repo private (HTTP 404).`,
          totalMergedCount: 0,
          excludedPromotionCount: 0,
          groups: emptyGroups,
        };
      }

      return {
        parsedRepo,
        status: "API_ERROR",
        notice: `GitHub API phản hồi lỗi HTTP ${status} — báo cáo vẫn tổng hợp đầy đủ phần Task từ hệ thống.`,
        totalMergedCount: 0,
        excludedPromotionCount: 0,
        groups: emptyGroups,
      };
    }

    let rawItems: unknown;
    try {
      rawItems = await response.json();
    } catch {
      return {
        parsedRepo,
        status: "API_ERROR",
        notice: "Dữ liệu JSON trả về từ GitHub API không hợp lệ.",
        totalMergedCount: 0,
        excludedPromotionCount: 0,
        groups: emptyGroups,
      };
    }

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      break;
    }

    let reachedOlderThanWindow = false;

    for (const raw of rawItems as RawGitHubPullRequest[]) {
      const prNumber = typeof raw.number === "number" ? raw.number : null;
      if (prNumber === null || seenPrNumbers.has(prNumber)) continue;

      const updatedAtStr = typeof raw.updated_at === "string" ? raw.updated_at : null;
      if (updatedAtStr) {
        const updatedDate = new Date(updatedAtStr);
        if (!Number.isNaN(updatedDate.getTime()) && updatedDate < input.fromUtc) {
          reachedOlderThanWindow = true;
          break;
        }
      }

      const mergedAtStr = typeof raw.merged_at === "string" ? raw.merged_at : null;
      if (!mergedAtStr) continue;

      const mergedDate = new Date(mergedAtStr);
      if (Number.isNaN(mergedDate.getTime())) continue;

      if (mergedDate < input.fromUtc || mergedDate > input.toUtc) {
        continue;
      }

      seenPrNumbers.add(prNumber);

      const title = typeof raw.title === "string" ? raw.title.trim() : `PR #${prNumber}`;
      const headBranch = typeof raw.head?.ref === "string" ? raw.head.ref : "";
      const baseBranch = typeof raw.base?.ref === "string" ? raw.base.ref : input.baseBranch;

      if (
        input.excludePromotionMerges &&
        isInternalPromotionMergePr({ title, headRef: headBranch, baseRef: baseBranch })
      ) {
        excludedPromotionCount += 1;
        continue;
      }

      const authorLogin =
        typeof raw.user?.login === "string" && raw.user.login.trim().length > 0
          ? raw.user.login.trim()
          : "unknown";
      const htmlUrl =
        typeof raw.html_url === "string" && raw.html_url.startsWith("https://github.com/")
          ? raw.html_url
          : `https://github.com/${parsedRepo.owner}/${parsedRepo.repo}/pull/${prNumber}`;

      const classified = classifyConventionalPrTitle(title);
      const mergedDateVi = formatHcmDateVi(formatHcmYmd(mergedDate)).slice(0, 5); // DD/MM

      collected.push({
        number: prNumber,
        title,
        authorLogin,
        htmlUrl,
        mergedAt: mergedDate.toISOString(),
        mergedDateVi,
        baseBranch,
        headBranch,
        group: classified.group,
      });
    }

    if (reachedOlderThanWindow || rawItems.length < GITHUB_PER_PAGE) {
      break;
    }
  }

  // Sort newest merged first within each Conventional Commit group
  collected.sort((a, b) => new Date(b.mergedAt).getTime() - new Date(a.mergedAt).getTime());

  const groups = createEmptyGroups();
  for (const item of collected) {
    groups[item.group].push(item);
  }

  return {
    parsedRepo,
    status: "OK",
    notice: null,
    totalMergedCount: collected.length,
    excludedPromotionCount,
    groups,
  };
}

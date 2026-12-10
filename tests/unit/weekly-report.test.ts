import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserStatus, WeeklyReportStatus } from "@prisma/client";
import { parseHcmDateBounds } from "@/lib/timezone";
import { PERMISSIONS, ROLES } from "@/modules/authorization/constants";
import {
  classifyConventionalPrTitle,
  formatWeeklyReportMarkdown,
  formatWeeklyReportZalo,
  isInternalPromotionMergePr,
  parseGitHubRepoUrl,
} from "@/modules/reports/weekly-report.parser";
import { fetchWeeklyGitHubPullRequests } from "@/modules/reports/weekly-report.github";
import type { AuthContext } from "@/types/auth";

const prismaMock = vi.hoisted(() => ({
  project: {
    findUnique: vi.fn(),
  },
  sprint: {
    findFirst: vi.fn(),
  },
  task: {
    findMany: vi.fn(),
  },
  projectWeeklyReport: {
    findMany: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

import {
  generateWeeklyReportPreviewService,
  listProjectWeeklyReportsService,
} from "@/modules/reports/weekly-report.service";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

function makeActor(role: "ADMIN" | "LEADER" | "MEMBER"): AuthContext {
  return {
    userId:
      role === "ADMIN"
        ? "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
        : "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    email: `${role.toLowerCase()}@test.local`,
    fullName: `${role} User`,
    status: UserStatus.ACTIVE,
    roles: [ROLES[role]],
    permissions: [PERMISSIONS.REPORT_READ, PERMISSIONS.PROJECT_READ],
  };
}

describe("weekly-report.parser — GitHub URL & Conventional Commits", () => {
  it("parses HTTPS, .git, trailing slash, sub-paths, and SSH GitHub URLs safely", () => {
    expect(parseGitHubRepoUrl("https://github.com/PhamNguyenKhanh/akatsuki_yui")).toEqual({
      owner: "PhamNguyenKhanh",
      repo: "akatsuki_yui",
    });
    expect(parseGitHubRepoUrl("https://github.com/PhamNguyenKhanh/akatsuki_yui.git/")).toEqual({
      owner: "PhamNguyenKhanh",
      repo: "akatsuki_yui",
    });
    expect(parseGitHubRepoUrl("https://github.com/PhamNguyenKhanh/akatsuki_yui/tree/dev")).toEqual({
      owner: "PhamNguyenKhanh",
      repo: "akatsuki_yui",
    });
    expect(parseGitHubRepoUrl("git@github.com:PhamNguyenKhanh/akatsuki_yui.git")).toEqual({
      owner: "PhamNguyenKhanh",
      repo: "akatsuki_yui",
    });

    // Rejects non-GitHub hosts and traversal segments
    expect(parseGitHubRepoUrl("https://gitlab.com/org/repo")).toBeNull();
    expect(parseGitHubRepoUrl("http://127.0.0.1:8080/org/repo")).toBeNull();
    expect(parseGitHubRepoUrl("https://github.com/../etc")).toBeNull();
    expect(parseGitHubRepoUrl("")).toBeNull();
  });

  it("classifies Conventional Commits and detects internal branch promotion merges", () => {
    expect(classifyConventionalPrTitle("feat(gamification): add Sprint Wrapped").group).toBe(
      "feat"
    );
    expect(classifyConventionalPrTitle("fix(tasks)!: handle HCM midnight deadline").group).toBe(
      "fix"
    );
    expect(classifyConventionalPrTitle("refactor: extract weekly parser").group).toBe(
      "refactor_perf"
    );
    expect(classifyConventionalPrTitle("perf(db): add composite index").group).toBe(
      "refactor_perf"
    );
    expect(classifyConventionalPrTitle("test(unit): cover weekly report").group).toBe(
      "docs_test_ops"
    );
    expect(classifyConventionalPrTitle("Update manual notes").group).toBe("other");

    expect(
      isInternalPromotionMergePr({
        title: "Merge branch 'function' into dev",
        headRef: "function",
        baseRef: "dev",
      })
    ).toBe(true);
    expect(
      isInternalPromotionMergePr({
        title: "Release dev to main",
        headRef: "dev",
        baseRef: "main",
      })
    ).toBe(true);
    expect(
      isInternalPromotionMergePr({
        title: "feat(reports): add weekly generator",
        headRef: "feat/weekly-report",
        baseRef: "dev",
      })
    ).toBe(false);
  });
});

describe("weekly-report.github — GitHub API fetcher & Asia/Ho_Chi_Minh filtering", () => {
  it("filters merged PRs within HCM date bounds, excludes unmerged/promotion PRs, and groups by prefix", async () => {
    // Window: 2026-12-04 .. 2026-12-10 in Asia/Ho_Chi_Minh
    // 2026-12-03T17:30:00Z = 2026-12-04 00:30 HCM (INSIDE window!)
    // 2026-12-03T16:30:00Z = 2026-12-03 23:30 HCM (OUTSIDE window!)
    const { fromUtc, toUtc } = parseHcmDateBounds("2026-12-04", "2026-12-10");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            number: 42,
            title: "feat(gamification): add Team Streak and Kudos",
            html_url: "https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/42",
            merged_at: "2026-12-09T14:00:00Z",
            updated_at: "2026-12-09T14:05:00Z",
            user: { login: "khanhpn" },
            head: { ref: "feat/gamification" },
            base: { ref: "dev" },
          },
          {
            number: 41,
            title: "Merge branch 'function' into dev",
            html_url: "https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/41",
            merged_at: "2026-12-09T10:00:00Z",
            updated_at: "2026-12-09T10:01:00Z",
            user: { login: "khanhpn" },
            head: { ref: "function" },
            base: { ref: "dev" },
          },
          {
            number: 40,
            title: "fix(timezone): exact HCM boundary",
            html_url: "https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/40",
            merged_at: "2026-12-03T17:30:00Z", // 2026-12-04 00:30 HCM -> IN!
            updated_at: "2026-12-03T17:35:00Z",
            user: { login: "minhtran" },
            head: { ref: "fix/tz" },
            base: { ref: "dev" },
          },
          {
            number: 39,
            title: "chore: closed without merge",
            html_url: "https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/39",
            merged_at: null,
            updated_at: "2026-12-05T08:00:00Z",
            user: { login: "minhtran" },
            head: { ref: "chore/abandoned" },
            base: { ref: "dev" },
          },
          {
            number: 38,
            title: "feat: before window in HCM",
            html_url: "https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/38",
            merged_at: "2026-12-03T16:30:00Z", // 2026-12-03 23:30 HCM -> OUT!
            updated_at: "2026-12-03T16:30:00Z",
            user: { login: "khanhpn" },
            head: { ref: "feat/old" },
            base: { ref: "dev" },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await fetchWeeklyGitHubPullRequests({
      repositoryUrl: "https://github.com/PhamNguyenKhanh/akatsuki_yui.git",
      fromUtc,
      toUtc,
      baseBranch: "dev",
      excludePromotionMerges: true,
      githubToken: "github_pat_mock_token",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("OK");
    expect(result.totalMergedCount).toBe(2);
    expect(result.excludedPromotionCount).toBe(1);
    expect(result.groups.feat.map((p) => p.number)).toEqual([42]);
    expect(result.groups.fix.map((p) => p.number)).toEqual([40]);
  });

  it("degrades gracefully when GITHUB_TOKEN is missing or GitHub returns 429 rate limit", async () => {
    const { fromUtc, toUtc } = parseHcmDateBounds("2026-12-04", "2026-12-10");

    const noToken = await fetchWeeklyGitHubPullRequests({
      repositoryUrl: "https://github.com/PhamNguyenKhanh/akatsuki_yui",
      fromUtc,
      toUtc,
      baseBranch: "dev",
      excludePromotionMerges: true,
      githubToken: undefined,
    });
    expect(noToken.status).toBe("NO_TOKEN");
    expect(noToken.notice).toContain("GITHUB_TOKEN");

    const rateLimitFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
        status: 403,
        headers: { "x-ratelimit-remaining": "0" },
      })
    );
    const rateLimited = await fetchWeeklyGitHubPullRequests({
      repositoryUrl: "https://github.com/PhamNguyenKhanh/akatsuki_yui",
      fromUtc,
      toUtc,
      baseBranch: "dev",
      excludePromotionMerges: true,
      githubToken: "github_pat_mock",
      fetchImpl: rateLimitFetch as unknown as typeof fetch,
    });
    expect(rateLimited.status).toBe("RATE_LIMITED");
  });
});

describe("weekly-report.service — Admin-only GitHub guard & Published visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forbids non-Admin users (LEADER / MEMBER) from invoking GitHub generation", async () => {
    const leader = makeActor("LEADER");
    const fetchSpy = vi.fn();

    await expect(
      generateWeeklyReportPreviewService(
        leader,
        PROJECT_ID,
        { from: "2026-12-04", to: "2026-12-10", baseBranch: "dev" },
        { fetchImpl: fetchSpy as unknown as typeof fetch, githubToken: "secret_pat" }
      )
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      statusCode: 403,
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("filters saved weekly reports to PUBLISHED only for non-Admin users while Admin sees all", async () => {
    const member = makeActor("MEMBER");
    const admin = makeActor("ADMIN");

    prismaMock.project.findUnique.mockResolvedValue({
      id: PROJECT_ID,
      name: "Akatsuki Yui",
      status: "ACTIVE",
      startDate: new Date("2026-12-01T00:00:00Z"),
      endDate: new Date("2026-12-31T00:00:00Z"),
      leaderId: member.userId,
      instructorId: null,
      members: [{ id: "m1", projectRole: "MEMBER" }],
    });
    prismaMock.projectWeeklyReport.findMany.mockResolvedValue([]);

    await listProjectWeeklyReportsService(member, PROJECT_ID);
    expect(prismaMock.projectWeeklyReport.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          projectId: PROJECT_ID,
          status: WeeklyReportStatus.PUBLISHED,
        },
      })
    );

    await listProjectWeeklyReportsService(admin, PROJECT_ID);
    expect(prismaMock.projectWeeklyReport.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          projectId: PROJECT_ID,
        },
      })
    );
  });

  it("generates full Markdown and Zalo drafts with DEC-048 planned estimate coverage for Admin", async () => {
    const admin = makeActor("ADMIN");
    prismaMock.project.findUnique.mockResolvedValue({
      id: PROJECT_ID,
      name: "Akatsuki Yui",
      status: "ACTIVE",
      repositoryUrl: "https://github.com/PhamNguyenKhanh/akatsuki_yui",
    });
    prismaMock.sprint.findFirst.mockResolvedValue({
      id: "22222222-2222-4222-8222-222222222222",
      name: "Sprint 10",
    });
    prismaMock.task.findMany.mockResolvedValue([
      {
        id: "33333333-3333-4333-8333-333333333333",
        title: "Implement Weekly Report Generator",
        status: "DONE",
        priority: "HIGH",
        deadline: new Date("2026-12-10T10:00:00Z"),
        completedAt: new Date("2026-12-09T09:00:00Z"),
        estimateHours: 6,
        progressNotes: "All green",
        sprintId: "22222222-2222-4222-8222-222222222222",
        assignees: [{ user: { fullName: "Khánh Phạm" } }],
        subtasks: [{ isCompleted: true }, { isCompleted: true }],
        dependencies: [],
      },
    ]);

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            number: 55,
            title: "feat(reports): add weekly report generator",
            html_url: "https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/55",
            merged_at: "2026-12-09T11:00:00Z",
            updated_at: "2026-12-09T11:00:00Z",
            user: { login: "PhamNguyenKhanh" },
            head: { ref: "feat/weekly" },
            base: { ref: "dev" },
          },
        ]),
        { status: 200 }
      )
    );

    const preview = await generateWeeklyReportPreviewService(
      admin,
      PROJECT_ID,
      { from: "2026-12-04", to: "2026-12-10", baseBranch: "dev" },
      {
        fetchImpl: fetchMock as unknown as typeof fetch,
        githubToken: "github_pat_test",
        now: new Date("2026-12-10T12:00:00Z"),
      }
    );

    expect(preview.payload.github.totalMergedCount).toBe(1);
    expect(preview.payload.tasks.stats.completedCount).toBe(1);
    expect(preview.payload.tasks.stats.completedPlannedEstimateHours).toBe(6);

    const md = formatWeeklyReportMarkdown(preview.payload);
    const zalo = formatWeeklyReportZalo(preview.payload);
    expect(md).toContain("DEC-048");
    expect(md).toContain("[#55](https://github.com/PhamNguyenKhanh/akatsuki_yui/pull/55)");
    expect(zalo).toContain("#55 feat(reports): add weekly report generator");
    expect(zalo).toContain("Khánh Phạm");
  });
});

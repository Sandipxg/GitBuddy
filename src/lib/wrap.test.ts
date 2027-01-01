import { describe, expect, it, vi } from "vitest";
import { buildWrap, defaultWrapYear, fetchWrap, parseWrapYear, pickArchetype, type WrapUserData } from "./wrap";
import { GitHubApiError } from "./github";

function user(days: [string, number][], extra: Partial<WrapUserData["contributionsCollection"]> = {}): WrapUserData {
  const total = days.reduce((a, [, n]) => a + n, 0);
  return {
    login: "octocat",
    name: "The Octocat",
    avatarUrl: "https://avatars.example/1",
    createdAt: "2011-01-25T18:44:36Z",
    followers: { totalCount: 10 },
    contributionsCollection: {
      totalCommitContributions: 40,
      totalPullRequestContributions: 6,
      totalIssueContributions: 2,
      totalPullRequestReviewContributions: 3,
      totalRepositoriesWithContributedCommits: 4,
      restrictedContributionsCount: 0,
      contributionCalendar: {
        totalContributions: total,
        weeks: [{ contributionDays: days.map(([date, contributionCount]) => ({ date, contributionCount })) }],
      },
      commitContributionsByRepository: [
        { repository: { nameWithOwner: "octocat/a", isPrivate: false, primaryLanguage: { name: "TypeScript", color: "#3178c6" } }, contributions: { totalCount: 30 } },
        { repository: { nameWithOwner: "secret/b", isPrivate: true, primaryLanguage: { name: "Go", color: "#00ADD8" } }, contributions: { totalCount: 10 } },
      ],
      pullRequestContributions: {
        totalCount: 6,
        nodes: [
          { pullRequest: { merged: true, repository: { owner: { login: "octocat" } } } },
          { pullRequest: { merged: true, repository: { owner: { login: "vercel", avatarUrl: "https://avatars.githubusercontent.com/u/14985020" } } } },
          { pullRequest: { merged: false, repository: { owner: { login: "facebook" } } } },
          null,
        ],
      },
      ...extra,
    },
    repositories: { nodes: [{ name: "new-one", createdAt: "2026-03-01T00:00:00Z", stargazerCount: 5, primaryLanguage: { name: "Go", color: "#00ADD8" } }, { name: "old", createdAt: "2025-03-01T00:00:00Z", stargazerCount: 50 }] },
  };
}

const DAYS: [string, number][] = [
  ["2025-12-31", 9], // outside the year: ignored
  ["2026-01-01", 2], // Thursday
  ["2026-01-02", 3],
  ["2026-01-03", 0],
  ["2026-03-14", 12], // Saturday
  ["2026-03-15", 1], // Sunday
];

describe("buildWrap", () => {
  const w = buildWrap(user(DAYS), 2026, new Date("2027-01-01T00:00:00Z"));

  it("keeps only the year's days and finds the highlights", () => {
    expect(w.days).toHaveLength(5);
    expect(w.activeDays).toBe(4);
    expect(w.busiestDay).toEqual({ date: "2026-03-14", count: 12 });
    expect(w.longestStreak).toBe(2);
    expect(w.months[0]).toBe(5);
    expect(w.months[2]).toBe(13);
    expect(w.busiestMonth).toBe(2);
    expect(w.favoriteWeekday).toBe(6);
    expect(w.weekendShare).toBeCloseTo(13 / 18);
    expect(w.daysInYear).toBe(365);
    expect(w.partial).toBe(false);
  });

  it("hides private repository names and weights languages by commits", () => {
    expect(w.topRepos.map((r) => r.name)).toEqual(["octocat/a", "A private repository"]);
    expect(w.languages[0]).toMatchObject({ name: "TypeScript", share: 0.75 });
  });

  it("counts merged and outside pull requests and the year's new repos", () => {
    expect(w.mergedPrs).toBe(2);
    expect(w.externalPrs).toBe(2);
    expect(w.newRepos).toBe(1);
    expect(w.newRepoStars).toBe(5);
    expect(w.newRepoList).toEqual([{ name: "new-one", stars: 5, language: "Go", color: "#00ADD8" }]);
    expect(w.prsSampled).toBe(3);
    expect(w.prOwners.map((o) => [o.login, o.prs])).toEqual([["vercel", 1], ["facebook", 1]]);
    expect(w.prOwners[0].avatarUrl).toContain("14985020");
  });

  it("marks the running year as partial", () => {
    expect(buildWrap(user(DAYS), 2026, new Date("2026-12-10T00:00:00Z")).partial).toBe(true);
  });
});

describe("pickArchetype", () => {
  const base = { total: 100, prs: 5, reviews: 0, issues: 0, externalPrs: 0, longestStreak: 3, weekendShare: 0.1, newRepos: 0 };
  it("picks by the strongest signal", () => {
    expect(pickArchetype({ ...base, total: 0 }).id).toBe("quiet");
    expect(pickArchetype({ ...base, reviews: 40 }).id).toBe("reviewer");
    expect(pickArchetype({ ...base, externalPrs: 12 }).id).toBe("explorer");
    expect(pickArchetype({ ...base, longestStreak: 45 }).id).toBe("machine");
    expect(pickArchetype({ ...base, weekendShare: 0.5 }).id).toBe("weekend");
    expect(pickArchetype({ ...base, issues: 20 }).id).toBe("hunter");
    expect(pickArchetype({ ...base, newRepos: 9 }).id).toBe("starter");
    expect(pickArchetype(base).id).toBe("builder");
  });
});

describe("years", () => {
  it("defaults to last year, or this year in December", () => {
    expect(defaultWrapYear(new Date("2027-01-01T00:00:00Z"))).toBe(2026);
    expect(defaultWrapYear(new Date("2026-12-05T00:00:00Z"))).toBe(2026);
  });
  it("accepts 2008 up to this year", () => {
    const now = new Date("2027-01-01T00:00:00Z");
    expect(parseWrapYear("2025", now)).toBe(2025);
    expect(parseWrapYear("2007", now)).toBeNull();
    expect(parseWrapYear("2028", now)).toBeNull();
    expect(parseWrapYear("abc", now)).toBeNull();
  });
});

describe("fetchWrap", () => {
  const ok = (body: unknown, status = 200) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

  it("asks GitHub for the whole calendar year", async () => {
    const f = ok({ data: { user: user(DAYS) } });
    const w = await fetchWrap("octocat", 2026, { token: "t", fetchImpl: f, now: new Date("2027-01-01T00:00:00Z") });
    expect(w.total).toBe(27);
    const sent = JSON.parse(f.mock.calls[0][1].body as string);
    expect(sent.variables).toEqual({ login: "octocat", from: "2026-01-01T00:00:00Z", to: "2026-12-31T23:59:59Z" });
  });

  it("reports unknown users, expired sign-ins and a missing token", async () => {
    await expect(fetchWrap("nobody", 2026, { token: "t", fetchImpl: ok({ data: { user: null }, errors: [{ type: "NOT_FOUND" }] }) })).rejects.toMatchObject({ kind: "not_found" });
    await expect(fetchWrap("octocat", 2026, { token: "t", fetchImpl: ok({}, 401) })).rejects.toMatchObject({ kind: "unauthorized" });
    await expect(fetchWrap("octocat", 2026, { token: "" })).rejects.toBeInstanceOf(GitHubApiError);
  });
});

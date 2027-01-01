import {
  activityStats,
  assessRepo,
  buildDiscoverQuery,
  buildSimilarReposQuery,
  DEFAULT_DISCOVER,
  filterSimilarRepos,
  issueStats,
  languageShares,
  monthlyActivity,
  weeklyActivity,
  pullStats,
  verdictFor,
  STAR_RANGES,
} from "./repoBuddy";
import { parseRepoRef } from "./github";
import type { DiscoverRepo, RepoInsights } from "./types";

const NOW = Date.parse("2026-06-01T00:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

function insights(overrides: Partial<RepoInsights> = {}, repo: Partial<RepoInsights["repo"]> = {}): RepoInsights {
  return {
    repo: {
      id: 1,
      name: "proj",
      full_name: "acme/proj",
      html_url: "https://github.com/acme/proj",
      description: "A project",
      homepage: null,
      owner: { login: "acme", avatar_url: "" },
      fork: false,
      archived: false,
      disabled: false,
      parent_full_name: null,
      language: "TypeScript",
      topics: [],
      license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
      default_branch: "main",
      stargazers_count: 2000,
      forks_count: 200,
      subscribers_count: 40,
      open_issues_count: 30,
      size: 4000,
      has_issues: true,
      has_discussions: false,
      has_wiki: false,
      created_at: daysAgo(1000),
      updated_at: daysAgo(1),
      pushed_at: daysAgo(1),
      ...repo,
    },
    languages: { TypeScript: 900, CSS: 100 },
    contributors: Array.from({ length: 30 }, (_, i) => ({
      login: `dev${i}`,
      avatar_url: "",
      html_url: "",
      contributions: 30 - i,
      bot: false,
    })),
    commits: Array.from({ length: 40 }, (_, i) => ({ sha: `${i}`, date: daysAgo(i * 2), author: `dev${i % 12}`, message: "m" })),
    closedPulls: Array.from({ length: 20 }, (_, i) => ({
      number: i,
      created_at: daysAgo(10 + i),
      closed_at: daysAgo(8 + i),
      merged_at: i % 5 === 0 ? null : daysAgo(8 + i),
      author: `dev${i}`,
      association: i % 2 ? "CONTRIBUTOR" : "MEMBER",
    })),
    openIssues: Array.from({ length: 10 }, (_, i) => ({
      number: i,
      title: `Issue ${i}`,
      html_url: "",
      created_at: daysAgo(3),
      comments: 1,
      labels: i < 6 ? ["good first issue"] : ["bug"],
      assigned: i === 0,
    })),
    community: {
      health_percentage: 100,
      readme: true,
      contributing: "https://github.com/acme/proj/blob/main/CONTRIBUTING.md",
      code_of_conduct: true,
      license: true,
      issue_template: true,
      pull_request_template: true,
    },
    releases: [],
    fetchedAt: NOW,
    ...overrides,
  };
}

describe("parseRepoRef", () => {
  it.each([
    ["facebook/react", { owner: "facebook", repo: "react" }],
    ["https://github.com/vercel/next.js", { owner: "vercel", repo: "next.js" }],
    ["github.com/a-b/c_d/tree/main/src", { owner: "a-b", repo: "c_d" }],
    ["https://github.com/o/r.git", { owner: "o", repo: "r" }],
    ["git@github.com:o/r.git", { owner: "o", repo: "r" }],
    [" o/r?tab=readme ", { owner: "o", repo: "r" }],
  ])("%s", (input, expected) => expect(parseRepoRef(input)).toEqual(expected));

  it.each(["", "react", "bad owner/x", "o/..", "-o/r", "o/r r"])("rejects %j", (input) => expect(parseRepoRef(input)).toBeNull());
});

describe("activityStats", () => {
  it("counts recent commits, authors and weekly buckets", () => {
    const a = activityStats(insights(), NOW);
    expect(a.daysSinceLastCommit).toBe(0);
    expect(a.commits30d).toBe(16);
    expect(a.commits90d).toBe(40);
    expect(a.commits90dCapped).toBe(false);
    expect(a.activeAuthors90d).toBe(12);
    expect(a.weekly).toHaveLength(12);
    expect(a.weekly.reduce((s, w) => s + w.commits, 0)).toBe(40);
  });

  it("falls back to pushed_at without commits", () => {
    expect(activityStats(insights({ commits: null }), NOW).daysSinceLastCommit).toBe(1);
  });
});

describe("pullStats / issueStats", () => {
  it("measures merge rate, speed and outside contributions, ignoring bots", () => {
    const p = pullStats([
      { number: 1, created_at: daysAgo(4), closed_at: daysAgo(2), merged_at: daysAgo(2), author: "a", association: "CONTRIBUTOR" },
      { number: 2, created_at: daysAgo(4), closed_at: daysAgo(3), merged_at: null, author: "b", association: "NONE" },
      { number: 3, created_at: daysAgo(4), closed_at: daysAgo(3), merged_at: daysAgo(3), author: "dependabot[bot]", association: "NONE" },
    ]);
    expect(p).toMatchObject({ sample: 2, merged: 1, mergeRate: 0.5, medianMergeDays: 2, outsideMerged: 1, outsideContributors: 1 });
    expect(pullStats(null).mergeRate).toBeNull();
  });

  it("counts each outside contributor once, however many PRs they had merged", () => {
    const mk = (number: number, author: string | null, association: string, merged = true) => ({
      number,
      created_at: daysAgo(4),
      closed_at: daysAgo(2),
      merged_at: merged ? daysAgo(2) : null,
      author,
      association,
    });
    const p = pullStats([
      mk(1, "ana", "CONTRIBUTOR"),
      mk(2, "Ana", "CONTRIBUTOR"),
      mk(3, "ben", "NONE"),
      mk(4, "cy", "CONTRIBUTOR", false),
      mk(5, "maintainer", "MEMBER"),
      mk(6, null, "NONE"),
    ]);
    expect(p).toMatchObject({ outsideMerged: 4, outsideContributors: 2 });
  });

  it("finds beginner issues across label spellings", () => {
    const mk = (labels: string[], assigned = false) => ({ number: 1, title: "", html_url: "", created_at: daysAgo(30), comments: 0, labels, assigned });
    const s = issueStats([mk(["good-first-issue"]), mk(["Beginner Friendly"], true), mk(["help wanted"]), mk(["bug"]), mk(["easy"])], NOW);
    expect(s.beginner).toHaveLength(3);
    expect(s.beginnerOpen).toHaveLength(2);
    expect(s.helpWanted).toBe(1);
    expect(s.unansweredRate).toBe(1);
  });
});

describe("assessRepo", () => {
  it("rates a healthy, welcoming project as great", () => {
    const a = assessRepo(insights(), NOW);
    expect(a.score).toBeGreaterThanOrEqual(75);
    expect(a.verdict.id).toBe("great");
    expect(a.checks.map((c) => c.id)).toEqual(["activity", "maintainers", "issues", "onboarding", "community"]);
    expect(a.checks.reduce((s, c) => s + c.max, 0)).toBe(100);
    expect(a.warnings).toEqual([]);
  });

  it("rates an abandoned project as not ideal", () => {
    const a = assessRepo(
      insights(
        {
          commits: [{ sha: "x", date: daysAgo(900), author: "solo", message: "" }],
          closedPulls: [],
          openIssues: [],
          contributors: [{ login: "solo", avatar_url: "", html_url: "", contributions: 5, bot: false }],
          community: null,
        },
        { license: null, pushed_at: daysAgo(900) },
      ),
      NOW,
    );
    expect(a.verdict.id).toBe("avoid");
    expect(a.warnings.some((w) => w.includes("No licence"))).toBe(true);
  });

  it("always rejects archived repositories", () => {
    const a = assessRepo(insights({}, { archived: true }), NOW);
    expect(a.score).toBeLessThanOrEqual(10);
    expect(a.verdict.id).toBe("avoid");
  });

  it("maps scores to verdicts", () => {
    expect([90, 60, 40, 10].map(verdictFor)).toEqual(["great", "good", "maybe", "avoid"]);
  });
});

describe("languageShares", () => {
  it("returns percentages and groups the tail", () => {
    expect(languageShares({ A: 50, B: 50 })).toEqual([
      { name: "A", percent: 50 },
      { name: "B", percent: 50 },
    ]);
    const many = languageShares({ A: 60, B: 10, C: 10, D: 10, E: 5, F: 3, G: 2 }, 4);
    expect(many.map((l) => l.name)).toEqual(["A", "B", "C", "Other"]);
    expect(many[3].percent).toBeCloseTo(20);
    expect(languageShares({})).toEqual([]);
  });
});

describe("buildDiscoverQuery", () => {
  it("builds a search query with activity window and filters", () => {
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, language: "C#", topic: "Machine Learning" }, NOW)).toBe(
      "good-first-issues:>=3 stars:100..5000 pushed:>=2026-05-02 archived:false is:public language:C# topic:machine-learning",
    );
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, language: "Jupyter Notebook", signal: "help-wanted-issues" }, NOW)).toContain(
      'help-wanted-issues:>=3 stars:100..5000 pushed:>=2026-05-02 archived:false is:public language:"Jupyter Notebook"',
    );
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, stars: "1; drop" }, NOW)).toContain("stars:>=10 ");
  });

  it("uses the chosen minimum for the two counted labels", () => {
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, minIssues: 1 }, NOW)).toMatch(/^good-first-issues:>=1 /);
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, signal: "help-wanted-issues", minIssues: 10 }, NOW)).toMatch(/^help-wanted-issues:>=10 /);
    // Anything odd falls back to 3.
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, minIssues: 0 }, NOW)).toMatch(/^good-first-issues:>=3 /);
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, minIssues: Number.NaN }, NOW)).toMatch(/^good-first-issues:>=3 /);
  });

  it("searches beginner topics without a label count, alongside the user's topic", () => {
    const q = buildDiscoverQuery({ ...DEFAULT_DISCOVER, signal: "first-timers-only", topic: "react" }, NOW);
    expect(q).toBe("topic:first-timers-only stars:100..5000 pushed:>=2026-05-02 archived:false is:public topic:react");
    expect(q).not.toContain("issues:>=");
  });

  it("adds no beginner qualifier for Any, and falls back to good first issue for unknown signals", () => {
    expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, signal: "any" }, NOW)).toBe(
      "stars:100..5000 pushed:>=2026-05-02 archived:false is:public",
    );
    const unknown = { ...DEFAULT_DISCOVER, signal: "label:anything" as unknown as typeof DEFAULT_DISCOVER.signal };
    expect(buildDiscoverQuery(unknown, NOW)).toMatch(/^good-first-issues:>=3 /);
  });

  it("accepts every star range offered in the form", () => {
    for (const r of STAR_RANGES) expect(buildDiscoverQuery({ ...DEFAULT_DISCOVER, stars: r.value }, NOW)).toContain(`stars:${r.value} `);
  });
});

describe("buildSimilarReposQuery / filterSimilarRepos", () => {
  it("builds a query from language and up to 2 normalized topics", () => {
    expect(buildSimilarReposQuery({ language: "TypeScript", topics: ["React", "UI Components", "Extra"] }, NOW)).toBe(
      "good-first-issues:>=1 pushed:>=2026-03-03 archived:false fork:false is:public language:TypeScript topic:react topic:ui-components"
    );
    expect(buildSimilarReposQuery({ language: "Jupyter Notebook", topics: [] }, NOW)).toBe(
      'good-first-issues:>=1 pushed:>=2026-03-03 archived:false fork:false is:public language:"Jupyter Notebook"'
    );
    expect(buildSimilarReposQuery({ language: null, topics: ["hacktoberfest"] }, NOW)).toBe(
      "good-first-issues:>=1 pushed:>=2026-03-03 archived:false fork:false is:public topic:hacktoberfest"
    );
    expect(buildSimilarReposQuery({ language: null, topics: [] }, NOW)).toBeNull();
  });

  it("excludes the current repo case-insensitively and caps results", () => {
    const item = (id: number, full_name: string): DiscoverRepo => ({
      id,
      full_name,
      html_url: `https://github.com/${full_name}`,
      description: null,
      owner: { login: full_name.split("/")[0], avatar_url: "" },
      language: "TypeScript",
      topics: [],
      stargazers_count: 100,
      forks_count: 10,
      open_issues_count: 5,
      pushed_at: null,
    });
    const list = [
      item(1, "Acme/Proj"),
      item(2, "org/one"),
      item(3, "org/two"),
      item(4, "org/three"),
      item(5, "org/four"),
      item(6, "org/five"),
      item(7, "org/six"),
      item(8, "org/seven"),
    ];
    const filtered = filterSimilarRepos(list, "acme/proj");
    expect(filtered).toHaveLength(6);
    expect(filtered.map((r) => r.full_name)).toEqual(["org/one", "org/two", "org/three", "org/four", "org/five", "org/six"]);
  });
});

describe("monthlyActivity", () => {
  it("splits a week at New Year in UTC and ignores future days", () => {
    const bars = monthlyActivity(
      [{ week: Date.UTC(2025, 11, 28) / 1000, days: [1, 2, 3, 4, 5, 6, 7] }],
      Date.UTC(2026, 0, 2, 12),
    );
    expect(bars.map((b) => b.commits)).toEqual([...Array(10).fill(0), 10, 11]);
  });

  it("counts leap day and ignores months outside the window", () => {
    const bars = monthlyActivity([
      { week: Date.UTC(2024, 1, 25) / 1000, days: [0, 0, 0, 0, 4, 2, 1] },
      { week: Date.UTC(2024, 0, 7) / 1000, days: [8, 0, 0, 0, 0, 0, 0] },
    ], Date.UTC(2025, 0, 1));
    expect(bars.map((b) => b.commits)).toEqual([4, 3, ...Array(10).fill(0)]);
  });

  it("keeps zero months for empty repositories", () => {
    expect(monthlyActivity([]).map((b) => b.commits)).toEqual(Array(12).fill(0));
  });
});

describe("weeklyActivity", () => {
  it("keeps the latest 12 UTC weeks and includes only elapsed days of this week", () => {
    const sunday = Date.UTC(2026, 0, 4);
    const week = (ago: number) => sunday / 1000 - ago * 7 * 86400;
    const bars = weeklyActivity([
      { week: week(12), days: [999, 0, 0, 0, 0, 0, 0] },
      { week: week(11), days: [0, 0, 0, 0, 0, 0, 3] },
      { week: week(0), days: [120, 4, 5, 0, 0, 0, 0] },
      { week: week(1), days: [1, 2, 3, 4, 5, 6, 7] },
    ], Date.UTC(2026, 0, 5, 12));
    expect(bars.map((b) => b.commits)).toEqual([3, ...Array(9).fill(0), 28, 124]);
  });
});

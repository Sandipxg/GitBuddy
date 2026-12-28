import {
  accountAgeYears,
  auditRepos,
  calculateDeveloperScore,
  computeTotals,
  creationTimeline,
  getPersona,
  getTier,
  languageStats,
  lastActivity,
  normalizedScore,
  recentlyActiveRepos,
  scoreBreakdown,
  tierProgress,
  topRepositories,
} from "./analytics";
import { repo } from "../test/fixtures";

describe("computeTotals", () => {
  it("sums repo counters and splits original vs forked", () => {
    const t = computeTotals([
      repo({ stargazers_count: 3, forks_count: 1, watchers_count: 3, size: 100 }),
      repo({ stargazers_count: 2, fork: true, open_issues_count: 4 }),
    ]);
    expect(t).toEqual({
      stars: 5,
      forks: 1,
      watchers: 3,
      openIssuesAndPulls: 4,
      sizeKb: 100,
      originalRepos: 1,
      forkedRepos: 1,
    });
  });
});

describe("developer score", () => {
  const repos = [
    repo({ stargazers_count: 10, forks_count: 4 }),
    repo({ stargazers_count: 5, fork: true }),
  ];

  it("uses stars×2 + forks + followers + original×3", () => {
    // stars 15×2=30, forks 4, followers 7, original 1×3=3
    expect(calculateDeveloperScore({ followers: 7 }, repos)).toBe(44);
  });

  it("breakdown parts add up to the total", () => {
    const b = scoreBreakdown({ followers: 7 }, repos);
    expect(b.parts.reduce((s, p) => s + p.points, 0)).toBe(b.total);
    expect(b.parts.find((p) => p.key === "stars")?.points).toBe(30);
  });

  it("returns 0 without data", () => {
    expect(calculateDeveloperScore(null, repos)).toBe(0);
    expect(calculateDeveloperScore({ followers: 1 }, null)).toBe(0);
  });

  it("normalizes raw points onto a monotonic 0–100 scale", () => {
    expect(normalizedScore(0)).toBe(0);
    expect(normalizedScore(-10)).toBe(0);
    expect(normalizedScore(Number.NaN)).toBe(0);

    const samples = [0, 1, 10, 50, 200, 500, 1000, 10_000, 194_000, 1_000_000, 1e12];
    const scores = samples.map(normalizedScore);
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeGreaterThanOrEqual(scores[i - 1]);
    }

    expect(normalizedScore(50)).toBe(54);
    expect(normalizedScore(200)).toBe(65);
    expect(normalizedScore(500)).toBe(71);
    expect(normalizedScore(1000)).toBe(74);
    expect(normalizedScore(194_000)).toBe(91);
    expect(normalizedScore(1_000_000)).toBe(93);
    expect(normalizedScore(1e12)).toBeLessThanOrEqual(100);
  });
});

describe("tiers", () => {
  it.each([
    [0, "GitHub Enthusiast"],
    [51, "Active Contributor"],
    [201, "Rising Star"],
    [501, "Elite Developer"],
    [1001, "OSS Legend"],
  ])("score %i → %s", (score, name) => {
    expect(getTier(score).name).toBe(name);
  });

  it("reports progress to the next tier", () => {
    const { next, progress } = tierProgress(125);
    expect(next?.name).toBe("Rising Star");
    expect(progress).toBeCloseTo(0.5);
  });

  it("caps at the top tier", () => {
    expect(tierProgress(5000)).toEqual({ next: null, progress: 1 });
  });
});

describe("languages & persona", () => {
  const repos = [
    repo({ language: "TypeScript" }),
    repo({ language: "TypeScript" }),
    repo({ language: "Go" }),
    repo({ language: null }),
  ];

  it("counts and sorts languages with percentages of detected repos", () => {
    const stats = languageStats(repos);
    expect(stats.map((s) => s.name)).toEqual(["TypeScript", "Go"]);
    expect(stats[0].percentage).toBeCloseTo(66.67, 1);
  });

  it("derives persona from the dominant language", () => {
    expect(getPersona(repos)).toBe("Frontend Architect");
    expect(getPersona([repo({ language: "Haskell" })])).toBe("Haskell Developer");
    expect(getPersona([])).toBe("Explorer");
    expect(getPersona([repo()])).toBe("Developer");
  });
});

describe("timeline & activity", () => {
  it("fills empty years with zero", () => {
    expect(
      creationTimeline([
        repo({ created_at: "2019-05-01T00:00:00Z" }),
        repo({ created_at: "2021-05-01T00:00:00Z" }),
        repo({ created_at: "2021-06-01T00:00:00Z" }),
      ]),
    ).toEqual([
      { year: 2019, count: 1 },
      { year: 2020, count: 0 },
      { year: 2021, count: 2 },
    ]);
  });

  it("counts recently pushed repos and finds the last activity", () => {
    const now = Date.parse("2024-06-30T00:00:00Z");
    const repos = [
      repo({ pushed_at: "2024-06-01T00:00:00Z" }),
      repo({ pushed_at: "2023-01-01T00:00:00Z" }),
    ];
    expect(recentlyActiveRepos(repos, 90, now)).toBe(1);
    expect(lastActivity(repos)?.toISOString()).toBe("2024-06-01T00:00:00.000Z");
    expect(lastActivity([])).toBeNull();
  });
});

describe("auditRepos", () => {
  it("computes rates and averages", () => {
    const a = auditRepos([
      repo({ description: "x", license: { key: "mit", name: "MIT", spdx_id: "MIT" }, stargazers_count: 4 }),
      repo({ fork: true, homepage: "https://x.dev" }),
    ]);
    expect(a.originalityRate).toBe(50);
    expect(a.documentationRate).toBe(50);
    expect(a.licenseRate).toBe(50);
    expect(a.homepageRate).toBe(50);
    expect(a.avgStars).toBe(2);
    expect(a.healthScore).toBe(50);
  });

  it("handles no repos", () => {
    expect(auditRepos([]).healthScore).toBe(0);
  });
});

describe("misc", () => {
  it("ranks top repositories by stars + forks", () => {
    const a = repo({ name: "a", stargazers_count: 1 });
    const b = repo({ name: "b", stargazers_count: 5 });
    expect(topRepositories([a, b], 1)).toEqual([b]);
  });

  it("computes account age in whole years, minimum 1", () => {
    const now = Date.parse("2024-06-30T00:00:00Z");
    expect(accountAgeYears("2020-01-01T00:00:00Z", now)).toBe(4);
    expect(accountAgeYears("2024-06-01T00:00:00Z", now)).toBe(1);
    expect(accountAgeYears(null, now)).toBe(0);
  });
});

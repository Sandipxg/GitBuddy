import { describe, expect, it } from "vitest";
import {
  absoluteProgress,
  currentStreak,
  levelFromXp,
  percentile,
  profileReadmeCommits,
  rankCohort,
  relativeWeight,
  scoreCohort,
  tierForScore,
  xpForLevel,
  xpFromTotals,
  type ActivityStats,
} from "./scoring";

const idle: ActivityStats = { activeDays: 0, streak: 0, commits: 0, prs: 0, reviews: 0, repos: 0 };
const maxed: ActivityStats = { activeDays: 365, streak: 365, commits: 2000, prs: 300, reviews: 0, repos: 50 };

describe("scoreCohort", () => {
  it("gives idle users 0, whatever the cohort", () => {
    expect(scoreCohort([idle])).toEqual([0]);
    expect(scoreCohort([idle, idle, maxed])[0]).toBe(0);
  });

  it("scores a lone user on absolute progress only", () => {
    expect(scoreCohort([maxed])).toEqual([1000]);
    const half = { ...idle, commits: 44 }; // log1p(44)/log1p(2000) ≈ 0.5
    expect(scoreCohort([half])[0]).toBe(Math.round(1000 * 0.25 * absoluteProgress(44, 2000)));
  });

  it("log-scales volume, so spam pays less and less", () => {
    const [a, b, c] = [10, 100, 1000].map((commits) => scoreCohort([{ ...idle, commits }])[0]);
    expect(b - a).toBeGreaterThan(0);
    expect(c - b).toBeLessThan(b - a + 20);
  });

  it("blends in percentile as the cohort grows", () => {
    expect(relativeWeight(1)).toBe(0);
    expect(relativeWeight(11)).toBeCloseTo(0.25);
    expect(relativeWeight(21)).toBe(0.5);
    expect(relativeWeight(500)).toBe(0.5);
    expect(percentile(5, [1, 5, 9])).toBe(0.5);
    expect(percentile(5, [5, 5])).toBe(0.5);
  });
});

describe("tiers, XP and levels", () => {
  it("maps scores to DevTrack's tiers", () => {
    expect([0, 199, 200, 400, 600, 750, 899, 900, 1000].map(tierForScore)).toEqual([
      "bronze",
      "bronze",
      "silver",
      "gold",
      "platinum",
      "diamond",
      "diamond",
      "legend",
      "legend",
    ]);
  });

  it("derives XP from lifetime totals and levels from XP", () => {
    expect(xpFromTotals({ commits: 3, prs: 2, reviews: 1 })).toBe(30 + 80 + 15);
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(xpForLevel(10))).toBe(10);
    expect(levelFromXp(xpForLevel(10) - 1)).toBe(9);
  });
});

describe("rankCohort", () => {
  it("sorts by score, then legacy score, then login", () => {
    const ranked = rankCohort([
      { login: "zed", ...idle },
      { login: "amy", ...idle },
      { login: "max", ...maxed },
    ]);
    expect(ranked.map((e) => [e.login, e.rank, e.tier])).toEqual([
      ["max", 1, "legend"],
      ["amy", 2, "bronze"],
      ["zed", 3, "bronze"],
    ]);
  });
});

describe("currentStreak", () => {
  const now = new Date("2026-12-18T15:00:00Z");
  it("counts the run ending today or yesterday", () => {
    expect(currentStreak(["2026-12-16", "2026-12-17", "2026-12-18"], now)).toBe(3);
    expect(currentStreak(["2026-12-14", "2026-12-16", "2026-12-17"], now)).toBe(2);
  });
  it("is 0 when the last active day is older", () => {
    expect(currentStreak(["2026-12-15", "2026-12-16"], now)).toBe(0);
    expect(currentStreak([], now)).toBe(0);
  });
});

describe("profileReadmeCommits", () => {
  it("sums commits to login/login per day, case-insensitively", () => {
    const map = profileReadmeCommits("Octo", [
      { repository: { nameWithOwner: "octo/OCTO" }, contributions: { nodes: [
        { occurredAt: "2026-12-01T10:00:00Z", commitCount: 2 },
        { occurredAt: "2026-12-01T18:00:00Z", commitCount: 1 },
      ] } },
      { repository: { nameWithOwner: "octo/app" }, contributions: { nodes: [{ occurredAt: "2026-12-01T10:00:00Z", commitCount: 9 }] } },
    ]);
    expect(map.get("2026-12-01")).toBe(3);
  });
});

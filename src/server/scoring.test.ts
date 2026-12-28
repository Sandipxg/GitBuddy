import { describe, expect, it } from "vitest";
import {
  BADGE_RULES,
  badgesFor,
  currentStreak,
  isPeriod,
  leagueFor,
  levelFor,
  longestStreak,
  PERIODS,
  PULSE_PARTS,
  PULSE_PARTS_BY_PERIOD,
  pulse,
  pulseForPeriod,
  rankEntries,
  saturate,
  sliceCalendarDays,
  type ActivityStats,
  type PeriodActivity,
} from "./scoring";

const idle: ActivityStats = { activeWeeks: 0, currentStreak: 0, longestStreak: 0, contributions: 0, commits: 0, prs: 0, reviews: 0, repos: 0 };
const busy: ActivityStats = { activeWeeks: 50, currentStreak: 9, longestStreak: 40, contributions: 1500, commits: 1200, prs: 80, reviews: 30, repos: 12 };
const idlePeriod: PeriodActivity = { activeDays: 0, longestStreak: 0, contributions: 0, commits: 0, prs: 0, reviews: 0, repos: 0 };

describe("pulse", () => {
  it("has parts worth 100 points", () => {
    expect(PULSE_PARTS.reduce((s, p) => s + p.points, 0)).toBe(100);
  });

  it("is 0 for no activity and stays under 100", () => {
    expect(pulse(idle)).toBe(0);
    const huge = pulse({ ...busy, activeWeeks: 52, commits: 1e6, prs: 1e5, reviews: 1e5, repos: 1e4, longestStreak: 365 });
    expect(huge).toBeLessThan(100);
    expect(huge).toBeGreaterThan(90);
  });

  it("gives half a part's points at its half value", () => {
    expect(saturate(25, 25)).toBe(0.5);
    expect(pulse({ ...idle, prs: 25 })).toBe(12.5);
  });

  it("rewards early progress more than piling on", () => {
    const gain = (from: number, to: number) => pulse({ ...idle, commits: to }) - pulse({ ...idle, commits: from });
    expect(gain(0, 100)).toBeGreaterThan(gain(1000, 1100) * 5);
  });

  it("ignores negative and non-finite values", () => {
    expect(pulse({ ...idle, prs: -5, commits: Number.NaN })).toBe(0);
  });

  it("sums to 100 for every period and handles zero-activity and saturation", () => {
    for (const p of PERIODS) {
      expect(isPeriod(p)).toBe(true);
      expect(PULSE_PARTS_BY_PERIOD[p].reduce((s, part) => s + part.points, 0)).toBe(100);
    }
    expect(isPeriod("day")).toBe(false);

    // Zero activity yields 0 on both week and month.
    expect(pulseForPeriod(idlePeriod, "week")).toBe(0);
    expect(pulseForPeriod(idlePeriod, "month")).toBe(0);

    // Exact half-targets earn half of that part's points.
    expect(pulseForPeriod({ ...idlePeriod, prs: 1 }, "week")).toBe(12.5);
    expect(pulseForPeriod({ ...idlePeriod, activeDays: 3 }, "week")).toBe(12.5);
    expect(pulseForPeriod({ ...idlePeriod, commits: 10 }, "week")).toBe(10);
    expect(pulseForPeriod({ ...idlePeriod, prs: 3 }, "month")).toBe(12.5);
    expect(pulseForPeriod({ ...idlePeriod, activeDays: 8 }, "month")).toBe(12.5);
    expect(pulseForPeriod({ ...idlePeriod, commits: 30 }, "month")).toBe(10);

    // Saturation: extreme values approach 100 without reaching/exceeding it, and early progress beats piling on.
    const maxedWeek = pulseForPeriod({ activeDays: 7, longestStreak: 7, contributions: 1e6, commits: 1e6, prs: 1e5, reviews: 1e5, repos: 1e4 }, "week");
    const maxedMonth = pulseForPeriod({ activeDays: 30, longestStreak: 30, contributions: 1e6, commits: 1e6, prs: 1e5, reviews: 1e5, repos: 1e4 }, "month");
    expect(maxedWeek).toBeLessThan(100);
    expect(maxedWeek).toBeGreaterThan(80);
    expect(maxedMonth).toBeLessThan(100);
    expect(maxedMonth).toBeGreaterThan(88);

    const weekGain = (from: number, to: number) =>
      pulseForPeriod({ ...idlePeriod, commits: to }, "week") - pulseForPeriod({ ...idlePeriod, commits: from }, "week");
    expect(weekGain(0, 10)).toBeGreaterThan(weekGain(100, 110) * 5);
  });
});

describe("leagues and levels", () => {
  it("maps Pulse to leagues", () => {
    expect([0, 14.9, 15, 30, 50, 65, 79.9, 80].map(leagueFor)).toEqual([
      "spark",
      "spark",
      "flame",
      "blaze",
      "comet",
      "nova",
      "nova",
      "supernova",
    ]);
  });

  it("grows the level with the square root of contributions", () => {
    expect([0, 9, 10, 40, 90, 1000].map(levelFor)).toEqual([1, 1, 2, 3, 4, 11]);
  });
});

describe("badges", () => {
  it("awards nothing for no activity and no rank", () => {
    expect(badgesFor(idle, null)).toEqual([]);
  });

  it("awards activity and rank badges in display order", () => {
    const ids = badgesFor(busy, 2).map((b) => b.id);
    expect(ids).toEqual(["podium", "marathon", "every-week", "commit-machine", "pr-pro", "reviewer", "explorer", "centurion", "on-fire", "first-pr"]);
    expect(badgesFor(busy, 7).map((b) => b.id)).toContain("top10");
    expect(badgesFor(busy, 11).map((b) => b.id)).not.toContain("top10");
  });

  it("has unique ids", () => {
    expect(new Set(BADGE_RULES.map((b) => b.id)).size).toBe(BADGE_RULES.length);
  });
});

describe("rankEntries", () => {
  it("sorts by Pulse, then contributions, then join time, then login", () => {
    const at = (m: number) => `2026-12-18T00:0${m}:00.000Z`;
    const ranked = rankEntries([
      { login: "late", firstCheckedAt: at(5), ...idle, contributions: 3 },
      { login: "early", firstCheckedAt: at(1), ...idle, contributions: 3 },
      { login: "more", firstCheckedAt: at(9), ...idle, contributions: 4 },
      { login: "star", firstCheckedAt: at(9), ...busy },
    ]);
    expect(ranked.map((e) => [e.login, e.rank])).toEqual([
      ["star", 1],
      ["more", 2],
      ["early", 3],
      ["late", 4],
    ]);
    expect(ranked[0]).toMatchObject({ league: leagueFor(pulse(busy)), level: levelFor(1500) });
    expect(ranked[0].badges.map((b) => b.id)).toContain("podium");
  });

  it("ranks week/month by period Pulse while keeping 12-month level and milestone badges", () => {
    const at = "2026-12-18T00:00:00.000Z";
    const ranked = rankEntries(
      [
        {
          login: "veteran",
          firstCheckedAt: at,
          ...busy,
          week: { activeDays: 1, longestStreak: 1, contributions: 2, commits: 2, prs: 0, reviews: 0, repos: 1 },
        },
        {
          login: "sprinter",
          firstCheckedAt: at,
          ...idle,
          contributions: 25,
          week: { activeDays: 6, longestStreak: 5, contributions: 25, commits: 20, prs: 3, reviews: 2, repos: 3 },
        },
        {
          login: "legacy",
          firstCheckedAt: at,
          ...busy,
          week: null,
        },
      ],
      "week",
    );

    expect(ranked.map((e) => [e.login, e.rank])).toEqual([
      ["sprinter", 1],
      ["veteran", 2],
    ]);
    // Active tab rank drives Podium, with week-specific description.
    const podium = ranked[0].badges.find((b) => b.id === "podium");
    expect(podium?.description).toBe("Top 3 on this week's board");
    // Level and milestone badges stay based on 12-month stats.
    expect(ranked[0].level).toBe(levelFor(25));
    expect(ranked[1].level).toBe(levelFor(1500));
    expect(ranked[1].badges.map((b) => b.id)).toContain("commit-machine");
    // Displayed activity reflects the active period.
    expect(ranked[0]).toMatchObject({ activeDays: 6, prs: 3, commits: 20 });
  });
});

describe("streaks", () => {
  const days = (list: [string, number][]) => list.map(([date, count]) => ({ date, count }));
  const now = new Date("2026-12-18T15:00:00Z");

  it("finds the longest run", () => {
    expect(longestStreak(days([["2026-01-01", 1], ["2026-01-02", 3], ["2026-01-03", 0], ["2026-01-04", 1], ["2026-01-05", 1], ["2026-01-06", 2]]))).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("counts the current streak back from today, or from yesterday if today is quiet", () => {
    expect(currentStreak(days([["2026-12-16", 1], ["2026-12-17", 1], ["2026-12-18", 2]]), now)).toBe(3);
    expect(currentStreak(days([["2026-12-16", 1], ["2026-12-17", 1], ["2026-12-18", 0]]), now)).toBe(2);
    expect(currentStreak(days([["2026-12-15", 1], ["2026-12-16", 1]]), now)).toBe(0);
  });

  it("slices calendar days to the last 7 and 30 UTC dates inclusive", () => {
    const sample = days([
      ["2026-11-18", 5], // 31 days ago: excluded from 30d
      ["2026-11-19", 1], // 30th day inclusive: included in 30d
      ["2026-12-11", 4], // 8 days ago: excluded from 7d
      ["2026-12-12", 2], // 7th day inclusive: included in 7d
      ["2026-12-18", 3], // today: included in both
    ]);
    expect(sliceCalendarDays(sample, 7, now).map((d) => d.date)).toEqual(["2026-12-12", "2026-12-18"]);
    expect(sliceCalendarDays(sample, 30, now).map((d) => d.date)).toEqual(["2026-11-19", "2026-12-11", "2026-12-12", "2026-12-18"]);
  });
});

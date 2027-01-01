import { nearestMatch } from "./wrapMatch";
import { rankAll, type Entry } from "./leaderboard";

const entry = (login: string, s: Partial<Entry>): Entry => ({
  login,
  displayLogin: login,
  name: null,
  avatarUrl: `https://avatars.githubusercontent.com/${login}`,
  activeWeeks: 20,
  currentStreak: 0,
  longestStreak: 5,
  contributions: 100,
  commits: 80,
  prs: 5,
  reviews: 1,
  repos: 3,
  checks: 1,
  firstCheckedAt: "2026-06-01T00:00:00Z",
  lastCheckedAt: "2026-06-01T00:00:00Z",
  ...s,
});

describe("nearestMatch", () => {
  const board = rankAll([
    entry("tiny", { contributions: 12, prs: 0, reviews: 0, longestStreak: 1, activeWeeks: 3, repos: 1 }),
    entry("mid", { contributions: 1100, prs: 60, reviews: 30, longestStreak: 15, activeWeeks: 38, repos: 12 }),
    entry("huge", { contributions: 9000, prs: 800, reviews: 600, longestStreak: 200, activeWeeks: 52, repos: 90 }),
    entry("me", { contributions: 1184, prs: 64, reviews: 31, longestStreak: 16, activeWeeks: 36, repos: 14 }),
  ]);
  const me = { login: "Me", contributions: 1184, prs: 64, reviews: 31, longestStreak: 16, activeDays: 252, repos: 14 };

  it("finds the closest developer, never yourself", () => {
    const m = nearestMatch(board, me)!;
    expect(m.login).toBe("mid");
    expect(m.similarity).toBeGreaterThan(80);
    expect(m.similarity).toBeLessThanOrEqual(99);
    expect(m.total).toBe(4);
    expect(m.stats).toEqual({ contributions: 1100, prs: 60, reviews: 30, longestStreak: 15 });
  });

  it("scores far-off matches low and returns null on an empty board", () => {
    const far = nearestMatch(rankAll([board[0]].map((e) => ({ ...e }))), me)!;
    expect(far.similarity).toBeLessThan(30);
    expect(nearestMatch([], me)).toBeNull();
  });
});

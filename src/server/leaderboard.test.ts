import { describe, expect, it } from "vitest";
import { checkRank, LeaderboardError, LIMITS, rankAll, readBoard, type FetchedProfile, type ProfileFetcher } from "./leaderboard";
import type { ActivityStats } from "./scoring";
import { MemoryStore } from "./stores";

const HOUR = 3600_000;

/** Activity where `n` drives every signal, so a higher n always ranks higher. */
const activity = (n: number): ActivityStats => ({
  activeWeeks: Math.min(n, 52),
  currentStreak: Math.min(n, 5),
  longestStreak: n,
  contributions: n * 12,
  commits: n * 10,
  prs: n,
  reviews: n,
  repos: Math.ceil(n / 4),
});

function setup(levels: Record<string, number> = {}) {
  let now = Date.UTC(2026, 11, 18, 12, 0, 0);
  const store = new MemoryStore(() => now);
  const calls: string[] = [];
  const fetcher: ProfileFetcher = async (login) => {
    calls.push(login);
    const n = levels[login.toLowerCase()];
    if (n === undefined) throw new LeaderboardError(404, "not_found", "no such user");
    const p: FetchedProfile = { login, name: null, avatarUrl: `https://avatars.example/${login}`, ...activity(n) };
    return p;
  };
  const check = (username: string, ip = "ip-a") => checkRank(store, { username, ipHash: ip, now: new Date(now) }, fetcher);
  const advance = (ms: number) => (now += ms);
  const setLevel = (login: string, n: number) => (levels[login] = n);
  return { store, check, advance, calls, setLevel };
}

async function rejects(p: Promise<unknown>): Promise<LeaderboardError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof LeaderboardError) return e;
    throw e;
  }
  throw new Error("expected a LeaderboardError");
}

describe("checkRank", () => {
  it("adds a first-time user and reports their rank", async () => {
    const { check } = setup({ alice: 120 });
    const r = await check("alice");
    expect(r.entry).toMatchObject({ login: "alice", displayLogin: "alice", commits: 1200, rank: 1, checks: 1 });
    expect(r.entry.score).toBeGreaterThan(0);
    expect(r.entry.badges.find((b) => b.id === "rank")).toMatchObject({ label: "Number 1", tier: 4 });
    expect(r).toMatchObject({ total: 1, previousRank: null, checksLeft: LIMITS.perUserChecks - 1 });
  });

  it("re-checking updates the score and moves the rank", async () => {
    const { check, advance, setLevel } = setup({ alice: 10, bob: 30 });
    await check("alice", "ip-1");
    advance(HOUR);
    await check("bob", "ip-2");
    advance(HOUR);
    setLevel("alice", 50);
    const r = await check("alice", "ip-1");
    expect(r.previousRank).toBe(2);
    expect(r.entry).toMatchObject({ rank: 1, commits: 500, checks: 2 });
  });

  it("allows 3 checks per username per 24 h, then refuses", async () => {
    const { check, calls, advance } = setup({ alice: 10 });
    for (let i = 0; i < LIMITS.perUserChecks; i++) await check("alice", `ip-${i}`);
    const err = await rejects(check("alice", "ip-other"));
    expect(err).toMatchObject({ status: 429, code: "user_limit" });
    // The refused check still asks GitHub, to confirm who is asking.
    expect(calls).toHaveLength(LIMITS.perUserChecks + 1);
    advance(LIMITS.perUserWindowSec * 1000 + 1);
    await expect(check("alice", "ip-other")).resolves.toBeTruthy();
  });

  it("does not count checks that fail", async () => {
    const { check, setLevel } = setup({});
    // More failures than the allowance, each from a different network.
    for (let i = 0; i <= LIMITS.perUserChecks; i++) {
      expect((await rejects(check("alice", `ip-${i}`))).code).toBe("not_found");
    }
    setLevel("alice", 10);
    await expect(check("alice", "ip-own")).resolves.toMatchObject({ checksLeft: LIMITS.perUserChecks - 1 });
  });

  it("counts usernames case-insensitively", async () => {
    const { check } = setup({ alice: 10 });
    await check("alice", "ip-1");
    await check("Alice", "ip-2");
    await check("ALICE", "ip-3");
    expect((await rejects(check("aLiCe", "ip-4"))).code).toBe("user_limit");
  });

  it("blocks an IP for 24 h after a burst, even for other usernames", async () => {
    const scores = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`user${i}`, i]));
    const { check, advance } = setup(scores);
    for (let i = 0; i < LIMITS.ipBurst.max; i++) await check(`user${i}`, "spammer");
    const err = await rejects(check("user15", "spammer"));
    expect(err).toMatchObject({ status: 429, code: "ip_blocked" });
    advance(2 * HOUR);
    expect((await rejects(check("user16", "spammer"))).code).toBe("ip_blocked");
    // Other networks are unaffected.
    await expect(check("user16", "someone-else")).resolves.toBeTruthy();
    advance(LIMITS.blockSec * 1000);
    await expect(check("user17", "spammer")).resolves.toBeTruthy();
  });

  it("blocks an IP that exceeds the daily cap spread over the day", async () => {
    const scores = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`u${i}`, i]));
    const { check, advance } = setup(scores);
    for (let i = 0; i < LIMITS.ipDaily.max; i++) {
      await check(`u${i}`, "slow-spammer");
      advance(11 * 60 * 1000); // stay under the 10-minute burst limit
    }
    expect((await rejects(check("u35", "slow-spammer"))).code).toBe("ip_blocked");
  });

  it("rejects invalid usernames before calling GitHub", async () => {
    const { check, calls } = setup({});
    expect(await rejects(check("not a user!"))).toMatchObject({ status: 400, code: "invalid_username" });
    expect(calls).toHaveLength(0);
  });

  it("passes GitHub errors through", async () => {
    const { check } = setup({});
    expect(await rejects(check("ghost-user"))).toMatchObject({ status: 404, code: "not_found" });
  });
});

describe("ranking", () => {
  it("orders by Pulse, then contributions, then who joined first", async () => {
    const { check, store, advance } = setup({ a: 5, b: 9, c: 5 });
    await check("c", "1");
    advance(1000);
    await check("b", "2");
    advance(1000);
    await check("a", "3");
    const { top, total } = await readBoard(store, 10, "A");
    expect(total).toBe(3);
    expect(top.map((e) => [e.login, e.rank])).toEqual([
      ["b", 1],
      ["c", 2],
      ["a", 3],
    ]);
    expect((await readBoard(store, 10, "a")).me).toMatchObject({ login: "a", rank: 3 });
    expect((await readBoard(store, 10, "nobody")).me).toBeNull();
    expect(top[1].score).toBe(top[2].score);
  });

  it("filters by league before the limit and keeps the overall ranks", async () => {
    const { store } = setup();
    for (let i = 0; i < 60; i++) {
      await store.upsert({ login: `u${i}`, displayLogin: `u${i}`, name: null, avatarUrl: "x", ...activity(i) });
    }
    const all = rankAll(await store.all());
    const last = all[all.length - 1];
    const same = all.filter((e) => e.league === last.league);
    expect(same[0].rank).toBeGreaterThan(1);
    expect(same.length).toBeGreaterThan(2);

    const board = await readBoard(store, 2, all[0].login, last.league);
    expect(board.top.map((e) => e.rank)).toEqual(same.slice(0, 2).map((e) => e.rank));
    expect(board.top.every((e) => e.league === last.league)).toBe(true);
    expect(board.total).toBe(60);
    expect(board.me).toMatchObject({ login: all[0].login, rank: 1 });
  });

  it("clamps the board size", async () => {
    const { store } = setup();
    for (let i = 0; i < 60; i++) {
      await store.upsert({ login: `u${i}`, displayLogin: `u${i}`, name: null, avatarUrl: "x", ...activity(i) });
    }
    expect((await readBoard(store, 500)).top).toHaveLength(50);
    expect((await readBoard(store, 0)).top).toHaveLength(10);
    expect((await readBoard(store, 3)).top[0]).toMatchObject({ login: "u59", rank: 1 });
  });

  it("enforces 7-day and 30-day stale-row boundaries on week and month boards", async () => {
    const DAY = 24 * HOUR;
    const now = Date.UTC(2026, 11, 1, 12, 0, 0);
    const store = new MemoryStore(() => now);
    const period = (n: number) => ({ activeDays: n, longestStreak: n, contributions: n * 5, commits: n * 4, prs: n, reviews: 1, repos: 1 });

    // Legacy row (no week/month snapshot) stays on year, excluded from week/month.
    await store.upsert({ login: "legacy", displayLogin: "legacy", name: null, avatarUrl: "x", ...activity(20) });
    // Fresh row checked at t = 0.
    await store.upsert({
      login: "alice",
      displayLogin: "alice",
      name: null,
      avatarUrl: "x",
      ...activity(10),
      week: period(4),
      month: period(12),
    });

    // At exact 7-day boundary: included on week and month.
    const at7d = new Date(now + 7 * DAY);
    expect((await readBoard(store, 10, "alice", undefined, "week", at7d)).top.map((e) => e.login)).toEqual(["alice"]);
    expect((await readBoard(store, 10, "alice", undefined, "week", at7d)).me?.login).toBe("alice");

    // 1 ms past 7 days: excluded from week, still included on month and year.
    const past7d = new Date(now + 7 * DAY + 1);
    expect((await readBoard(store, 10, "alice", undefined, "week", past7d)).top).toEqual([]);
    expect((await readBoard(store, 10, "alice", undefined, "week", past7d)).me).toBeNull();
    expect((await readBoard(store, 10, "alice", undefined, "month", past7d)).top.map((e) => e.login)).toEqual(["alice"]);

    // At exact 30-day boundary: included on month.
    const at30d = new Date(now + 30 * DAY);
    expect((await readBoard(store, 10, "alice", undefined, "month", at30d)).top.map((e) => e.login)).toEqual(["alice"]);

    // 1 ms past 30 days: excluded from month, still on year alongside legacy.
    const past30d = new Date(now + 30 * DAY + 1);
    expect((await readBoard(store, 10, "alice", undefined, "month", past30d)).top).toEqual([]);
    expect((await readBoard(store, 10, "alice", undefined, "year", past30d)).top.map((e) => e.login)).toEqual(["legacy", "alice"]);
  });
});

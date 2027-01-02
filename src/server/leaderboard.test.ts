import { describe, expect, it, vi } from "vitest";
import { checkRank, LeaderboardError, LIMITS, rankAll, readBoard, withRankMovement, type BadgeAward, type FetchedProfile, type ProfileFetcher } from "./leaderboard";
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

describe("badge history", () => {
  const DAY = 24 * HOUR;
  const row = (login: string, n: number) => ({ login, displayLogin: login, name: null, avatarUrl: "x", ...activity(n) });
  const streaks = (awards: BadgeAward[] | null) => (awards ?? []).filter((a) => a.id === "streak").map((a) => [a.tier, a.earnedAt]);

  it("saves the badges of a first check without a date or an announcement", async () => {
    const { check, store } = setup({ alice: 40 });
    const r = await check("alice");
    expect(r.newBadges).toEqual([]);
    expect(streaks(r.awards)).toEqual([[1, null], [2, null]]);
    expect(await store.awards("alice")).toEqual(r.awards);
  });

  it("dates the tiers earned since the last check and announces the highest", async () => {
    const { check, advance, setLevel } = setup({ alice: 5 });
    await check("alice");
    advance(DAY);
    setLevel("alice", 40);
    const r = await check("alice");
    const today = "2026-12-19T12:00:00.000Z";
    expect(streaks(r.awards)).toEqual([[1, today], [2, today]]);
    expect(r.newBadges.filter((b) => b.id === "streak")).toMatchObject([{ tier: 2, label: "30-day streak" }]);
    advance(DAY);
    expect((await check("alice")).newBadges).toEqual([]);
  });

  it("announces the first badge of someone who had none", async () => {
    const { check, store, advance, setLevel } = setup({ late: 0 });
    for (let i = 0; i < 100; i++) await store.upsert(row(`u${i}`, 60));
    advance(HOUR);
    expect(await check("late")).toMatchObject({ newBadges: [], awards: [] });
    advance(DAY);
    setLevel("late", 1);
    expect((await check("late")).newBadges.map((b) => b.label)).toEqual(["First PR", "First review"]);
  });

  it("keeps the first date of a badge that lapses and is earned again", async () => {
    const { check, advance, setLevel } = setup({ alice: 5 });
    await check("alice");
    const first = [];
    for (const level of [10, 5, 10]) {
      advance(DAY);
      setLevel("alice", level);
      const r = await check("alice");
      first.push([streaks(r.awards), r.newBadges.some((b) => b.id === "streak")]);
    }
    const kept = [[1, "2026-12-19T12:00:00.000Z"]];
    expect(first).toEqual([[kept, true], [kept, false], [kept, false]]);
  });

  it("starts the history of someone already on the board from their previous check", async () => {
    const { check, store, advance } = setup({ alice: 40 });
    await store.upsert({ ...row("alice", 10), reviews: 60 });
    advance(DAY);
    const r = await check("alice");
    expect(streaks(r.awards)).toEqual([[1, null], [2, "2026-12-19T12:00:00.000Z"]]);
    expect(r.awards).toContainEqual({ id: "reviews", tier: 3, earnedAt: null });
    expect(r.entry.badges.find((b) => b.id === "reviews")?.tier).toBe(2);
  });

  it("still ranks and shows the board when the history can't be read", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { check, store } = setup({ alice: 10 });
    store.awards = () => Promise.reject(new Error("no such table"));
    expect(await check("alice")).toMatchObject({ entry: { rank: 1 }, newBadges: [], awards: null });
    expect(await readBoard(store, 10, "alice")).toMatchObject({ me: { rank: 1 }, awards: null });
    expect(log).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });

  it("finds the history in any letter case", async () => {
    const { check, store } = setup({ alice: 10 });
    const { awards } = await check("alice");
    await store.addAwards("Alice", [{ id: "streak", tier: 1, earnedAt: "2027-01-01T00:00:00.000Z" }]);
    expect(await store.awards("ALICE")).toEqual(awards);
  });

  it("reads the history of the requested user only", async () => {
    const { check, store } = setup({ alice: 10, bob: 20 });
    await check("alice");
    await check("bob");
    const read = vi.spyOn(store, "awards");
    expect(await readBoard(store, 10)).not.toHaveProperty("awards");
    expect(read).not.toHaveBeenCalled();
    expect((await readBoard(store, 10, "Alice")).awards).toEqual(await store.awards("alice"));
    expect(read.mock.calls).toEqual([["alice"], ["alice"]]);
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

  it("pages through the board with an offset", async () => {
    const { store } = setup();
    for (let i = 0; i < 60; i++) {
      await store.upsert({ login: `u${i}`, displayLogin: `u${i}`, name: null, avatarUrl: "x", ...activity(i) });
    }
    const first = await readBoard(store, 50);
    const second = await readBoard(store, 50, undefined, undefined, 50);
    expect(first).toMatchObject({ total: 60, offset: 0, hasMore: true });
    expect(second).toMatchObject({ total: 60, offset: 50, hasMore: false });
    expect([...first.top, ...second.top].map((e) => e.rank)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    // A full last page has nothing after it.
    expect(await readBoard(store, 30, undefined, undefined, 30)).toMatchObject({ hasMore: false });
  });

  it("clamps the offset", async () => {
    const { store } = setup();
    for (let i = 0; i < 5; i++) {
      await store.upsert({ login: `u${i}`, displayLogin: `u${i}`, name: null, avatarUrl: "x", ...activity(i) });
    }
    const page = (offset: number) => readBoard(store, 2, undefined, undefined, offset);
    for (const offset of [-3, NaN, 0.9]) expect(await page(offset)).toMatchObject({ offset: 0, top: [{ rank: 1 }, { rank: 2 }] });
    for (const offset of [99, Infinity]) expect(await page(offset)).toMatchObject({ offset: 5, top: [], hasMore: false });
  });

  it("applies the offset within a league", async () => {
    const { store } = setup();
    for (let i = 0; i < 60; i++) {
      await store.upsert({ login: `u${i}`, displayLogin: `u${i}`, name: null, avatarUrl: "x", ...activity(i) });
    }
    const all = rankAll(await store.all());
    const { league } = all[all.length - 1];
    const same = all.filter((e) => e.league === league);
    const board = await readBoard(store, 50, undefined, league, 1);
    expect(board.top.map((e) => e.rank)).toEqual(same.slice(1, 51).map((e) => e.rank));
    expect(board).toMatchObject({ total: 60, offset: 1, hasMore: same.length > 51 });
    expect((await readBoard(store, same.length - 1, undefined, league)).hasMore).toBe(true);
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
});

describe("rank movement", () => {
  it("compares current ranks with the common previous snapshot", async () => {
    const { store } = setup();
    await store.upsert({ login: "alice", displayLogin: "alice", name: null, avatarUrl: "x", ...activity(30) });
    await store.upsert({ login: "bob", displayLogin: "bob", name: null, avatarUrl: "x", ...activity(10) });
    await store.upsert({ login: "carol", displayLogin: "carol", name: null, avatarUrl: "x", ...activity(5) });

    const current = rankAll(await store.all());
    const withMovement = withRankMovement(current, [
      { day: "2026-12-23", login: "alice", rank: 2, score: 50 },
      { day: "2026-12-23", login: "bob", rank: 1, score: 60 },
    ]);

    expect(withMovement.find((entry) => entry.login === "alice")?.movement).toBe(1);
    expect(withMovement.find((entry) => entry.login === "bob")?.movement).toBe(-1);
    expect(withMovement.find((entry) => entry.login === "carol")?.movement).toBeNull();
  });

  it("includes movement in the board response", async () => {
    const { store } = setup();
    await store.upsert({ login: "alice", displayLogin: "alice", name: null, avatarUrl: "x", ...activity(30) });
    await store.upsert({ login: "bob", displayLogin: "bob", name: null, avatarUrl: "x", ...activity(10) });
    // The previous snapshot can be older than yesterday when a cron run was missed.
    await store.saveRankSnapshots("2026-12-20", [
      { login: "alice", rank: 2, score: 50 },
      { login: "bob", rank: 1, score: 60 },
    ]);

    const board = await readBoard(store, 10, undefined, undefined, 0, "2026-12-25");

    expect(board.top.map((entry) => [entry.login, entry.movement])).toEqual([
      ["alice", 1],
      ["bob", -1],
    ]);

    const second = await readBoard(store, 1, undefined, undefined, 1, "2026-12-25");
    expect(second).toMatchObject({ top: [{ login: "bob", movement: -1 }], offset: 1, hasMore: false });
  });
});

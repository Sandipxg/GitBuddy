import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkRank,
  LeaderboardError,
  LIMITS,
  rankAll,
  readBoard,
  readEntry,
  type Entry,
  type FetchedProfile,
  type ProfileFetcher,
} from "./leaderboard";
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
    expect(r.entry.badges.map((b) => b.id)).toContain("podium");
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

  it("allows 3 checks per username per 24 h, then refuses without calling GitHub", async () => {
    const { check, calls, advance } = setup({ alice: 10 });
    for (let i = 0; i < LIMITS.perUserChecks; i++) await check("alice", `ip-${i}`);
    const err = await rejects(check("alice", "ip-other"));
    expect(err).toMatchObject({ status: 429, code: "user_limit" });
    expect(calls).toHaveLength(LIMITS.perUserChecks);
    advance(LIMITS.perUserWindowSec * 1000 + 1);
    await expect(check("alice", "ip-other")).resolves.toBeTruthy();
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
});

describe("board cache", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reuses the cached board within the 5-second TTL across reads and previousRank", async () => {
    const { store, check, setLevel } = setup({ alice: 10, bob: 20 });
    await store.upsert({ login: "alice", displayLogin: "alice", name: null, avatarUrl: "x", ...activity(10) });
    await store.upsert({ login: "bob", displayLogin: "bob", name: null, avatarUrl: "x", ...activity(20) });

    const allSpy = vi.spyOn(store, "all");
    await readBoard(store, 10);
    await readBoard(store, 10, "alice");
    await readEntry(store, "bob");
    await Promise.all([readBoard(store, 10), readEntry(store, "alice")]);
    expect(allSpy).toHaveBeenCalledTimes(1);

    setLevel("alice", 30);
    const updated = await check("alice");
    expect(updated.previousRank).toBe(2);
    expect(updated.entry.rank).toBe(1);
    // Only the post-upsert read hits store.all(); previousRank used the cache.
    expect(allSpy).toHaveBeenCalledTimes(2);
  });

  it("refreshes the cache after the 5-second TTL expires", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.UTC(2026, 11, 18, 12, 0, 0));

    const { store } = setup();
    await store.upsert({ login: "alice", displayLogin: "alice", name: null, avatarUrl: "x", ...activity(10) });
    const allSpy = vi.spyOn(store, "all");

    await readBoard(store, 10);
    expect(allSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(4_999);
    await readBoard(store, 10);
    expect(allSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await readBoard(store, 10);
    expect(allSpy).toHaveBeenCalledTimes(2);
  });

  it("makes a check visible immediately after it is saved", async () => {
    const { store, check } = setup({ alice: 10, bob: 30 });
    await check("alice", "ip-1");

    const allSpy = vi.spyOn(store, "all");
    const before = await readBoard(store, 10);
    expect(before.total).toBe(1);
    expect(allSpy).toHaveBeenCalledTimes(0);

    const saved = await check("bob", "ip-2");
    expect(saved.entry).toMatchObject({ login: "bob", rank: 1 });
    expect(saved.total).toBe(2);
    expect(saved.previousRank).toBeNull();

    const after = await readBoard(store, 10);
    expect(after.total).toBe(2);
    expect(after.top.map((e) => e.login)).toEqual(["bob", "alice"]);
    expect(await readEntry(store, "bob")).toMatchObject({ entry: { login: "bob", rank: 1 }, total: 2 });
    expect(allSpy).toHaveBeenCalledTimes(1);
  });

  it("does not let an in-flight read started before an upsert overwrite the invalidated cache", async () => {
    const { store, check } = setup({ alice: 20 });
    const allSpy = vi.spyOn(store, "all");

    let resolveStale!: (entries: Entry[]) => void;
    allSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveStale = resolve;
        }),
    );

    const staleRead = readBoard(store, 10);
    const saved = await check("alice");
    expect(saved.total).toBe(1);

    resolveStale([]);
    expect((await staleRead).total).toBe(0);

    const fresh = await readBoard(store, 10);
    expect(fresh.total).toBe(1);
    expect(fresh.top[0].login).toBe("alice");
  });

  it("does not cache a failed store.all() call", async () => {
    const { store } = setup();
    await store.upsert({ login: "alice", displayLogin: "alice", name: null, avatarUrl: "x", ...activity(10) });

    const allSpy = vi.spyOn(store, "all");
    allSpy.mockRejectedValueOnce(new Error("db down"));

    await expect(readBoard(store, 10)).rejects.toThrow("db down");

    const board = await readBoard(store, 10);
    expect(board.total).toBe(1);
    expect(board.top[0].login).toBe("alice");
    expect(allSpy).toHaveBeenCalledTimes(2);
  });

  it("prevents callers from mutating cached board data", async () => {
    const { store, check } = setup({ alice: 50 });
    await check("alice");

    const first = await readBoard(store, 10, "alice");
    first.top[0].rank = 999;
    first.top[0].badges.push({ id: "marathon", label: "Fake", description: "Fake" });
    first.top[0].badges[0].label = "Mutated";
    first.me!.score = 0;

    const entryRes = await readEntry(store, "alice");
    entryRes!.entry.rank = 999;

    const second = await readBoard(store, 10, "alice");
    expect(second.top[0].rank).toBe(1);
    expect(second.top[0].badges[0].label).not.toBe("Mutated");
    expect(second.top[0].badges.some((b) => b.label === "Fake")).toBe(false);
    expect(second.me!.score).toBeGreaterThan(0);
  });

  it("isolates caches per Store instance", async () => {
    const a = setup({ alice: 10 });
    const b = setup({ bob: 20 });
    await a.check("alice");
    await b.check("bob");

    expect((await readBoard(a.store, 10)).top.map((e) => e.login)).toEqual(["alice"]);
    expect((await readBoard(b.store, 10)).top.map((e) => e.login)).toEqual(["bob"]);
  });
});

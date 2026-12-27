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
});Finish issue #125 in this order.Stop and tell me if any step fails.

1. Check getRankedBoard and invalidateBoard: after store.upsert, can a new
  read reuse an inflight promise that started before the upsert ? Can that
   old promise's finally clear a newer inflight promise? If either is
possible, fix it and add a test that fails without the fix.Then run
   npx vitest run src / server.

2. Check whether the ContributionGraph.test.tsx failure happens without my
changes: git stash, run
   npx vitest run src / components / ContributionGraph.test.tsx,
  then git stash pop.If it passes without my changes, fix my change.
   Do not edit that test.

3. Run npm run check again.

4. Create the branch perf / cache - ranked - board.Run git status and confirm
   that only src / server / leaderboard.ts and src / server / leaderboard.test.ts
changed.Commit those two files with the message
"perf(leaderboard): cache ranked board for 5s per store"
   and push the branch.

5. Open a DRAFT pull request against main of Sandipxg / GitBuddy, using your
   PR description with updated test results.It must include "Closes #125".
   Do not mark it ready for review and do not merge it.If you cannot open
it, give me the link and the description so I can do it myself.
Running npm run check(Step 3) and waiting for it to finish.

…\GitBuddy $
npm run check


  > gitbuddy@2.0.0 check
    > npm run lint && npm run typecheck && npm test && npm run test: bot && vite build


      > gitbuddy@2.0.0 lint
        > eslint.


> gitbuddy@2.0.0 typecheck
  > tsc - b


  > gitbuddy@2.0.0 test
    > vitest run


 RUN  v5.1.2 C: /Users/tamil / Desktop / GitBuddy

 ✓ src / test / leaderboardApi.test.ts(7 tests) 1910ms
   ✓ leaderboard API(7)
     ✓ requires GitHub sign -in to check a rank on Vercel, ignoring a typed username 1876ms
 ✓ src / lib / repoBuddy.test.ts(24 tests) 42ms
 ✓ src / test / authSession.test.ts(1 test) 2024ms
   ✓ GitHub sign -in (1)
     ✓ keeps the GitHub login in the session, blocks edits and asks GitHub to pick an account 2022ms
 ✓ src / server / card.test.ts(4 tests) 24ms
 ✓ src / components / RelativeTime.test.tsx(6 tests) 48ms
 ❯ src / components / ContributionGraph.test.tsx(6 tests | 1 failed) 260ms
   ✓ buildCalendarGrid(3)
     ✓ returns empty weeks and labels for empty input 2ms
     ✓ pads the opening week based on UTC day of week 1ms
     ✓ replaces a cramped partial first month label when the next month starts within 3 columns 1ms
   ❯ ContributionGraph(3)
     × renders inline SVG cells and contribution count from the API 156ms
     ✓ shows empty message on 404 without flashing fallback image 36ms
     ✓ uses brand - colored ghchart fallback when API fails with 500 60ms
 ✓ src / components / LazyPageErrorBoundary.test.tsx(1 test) 92ms
 ✓ src / utils / exportPdf.capture.test.ts(1 test) 250ms
 ✓ src / components / AppShell.test.tsx(12 tests) 373ms
 ✓ src / pages / Leaderboard.test.tsx(4 tests) 706ms
 ✓ src / components / SearchBar.test.tsx(3 tests) 708ms
   ✓ SearchBar(3)
     ✓ normalizes profile URLs before searching 476ms
 ✓ src / components / CommandPalette.test.tsx(5 tests) 385ms
 ✓ src / components / RepoList.test.tsx(3 tests) 485ms
   ✓ RepoList(3)
     ✓ filters by language, forks and topic search 309ms
Not implemented: HTMLCanvasElement's getContext() method: without installing the @napi-rs/canvas npm package
 ✓ src / components / AuthGate.test.tsx(4 tests) 1239ms
   ✓ AuthGate(4)
     ✓ sends the user back to sign -in when the token can't be fetched 1061ms
stderr | src / components / AnimatedValue.test.tsx > AnimatedValue during a PDF capture > shows the final value while the count is still running
An update to AnimatedValue inside a test was not wrapped in act(...).

When testing, code that causes React state updates should be wrapped into act(...):

act(() => {
  /* fire events that update state */
});
/* assert on the output */

This ensures that you're testing the behavior the user would see in the browser. Learn more at https://react.dev/link/wrap-tests-with-act

 ✓ src / components / AnimatedValue.test.tsx(9 tests) 86ms
 ✓ src / lib / github.test.ts(31 tests) 30ms
 ✓ src / server / leaderboard.test.ts(18 tests) 35ms
 ✓ src / lib / insights.test.ts(4 tests) 18ms
 ✓ src / lib / router.test.ts(32 tests) 10ms
 ✓ src / lib / contributions.test.ts(6 tests) 35ms
 ✓ src / server / scoring.test.ts(13 tests) 21ms
 ✓ src / lib / compare.test.ts(6 tests) 9ms
 ✓ src / lib / leaderboard.test.ts(8 tests) 13ms
 ✓ src / lib / analytics.test.ts(19 tests) 9ms
 ✓ src / lib / issueFilters.test.ts(11 tests) 7ms
 ✓ src / lib / repoCompare.test.ts(6 tests) 6ms
 ✓ src / lib / palette.test.ts(4 tests) 6ms
 ✓ src / lib / programs.test.ts(3 tests) 6ms
 ✓ src / server / githubStats.test.ts(5 tests) 8ms
 ✓ src / lib / format.test.ts(4 tests) 5ms
 ✓ src / stores / recents.test.ts(2 tests) 4ms
 ✓ src / lib / search.test.ts(3 tests) 3ms
 ✓ src / utils / exportPdf.test.ts(4 tests) 4ms
 ✓ src / test / authApi.test.ts(3 tests) 3ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src / components / ContributionGraph.test.tsx > ContributionGraph > renders inline SVG cells and contribution count from the API
TestingLibraryElementError: Unable to find an element with the text: 4 contributions on May 4, 2026. This could be because the text is broken up by multiple elements.In this case, you can provide a function for your text matcher to make your matcher more flexible.

Ignored nodes: comments, script, style
  < body >
  <div>
  <div
      class="card-vignette contribution-graph-card"
  >
  <div
        class="panel-title-row"
  >
  <h3>
  GitHub Activity Calendar
    </h3>
    < span
class="contribution-total"
  >
  12
contributions in the last year
  </span>
  </div>
  < div
class="contribution-graph-wrapper"
  >
  <svg
          aria - label="octocat's GitHub contribution calendar"
class="contribution-graph-svg"
role = "img"
viewBox = "0 0 44 118"
  >
  <text
            class="contribution-axis-label"
x = "30"
y = "12"
  >
  May
  </text>
  < text
class="contribution-axis-label"
x = "0"
y = "43"
  >
  Mon
  </text>
  < text
class="contribution-axis-label"
x = "0"
y = "71"
  >
  Wed
  </text>
  < text
class="contribution-axis-label"
x = "0"
y = "99"
  >
  Fri
  </text>
  < rect
class="contribution-cell contribution-cell--2"
height = "11"
rx = "2"
ry = "2"
width = "11"
x = "30"
y = "34"
  >
  <title>
  4 contributions on 4 May 2026
    </title>
    </rect>
    < rect
class="contribution-cell contribution-cell--4"
height = "11"
rx = "2"
ry = "2"
width = "11"
x = "30"
y = "48"
  >
  <title>
  8 contributions on 5 May 2026
    </title>
    </rect>
    </svg>
    </div>
    < div
aria - hidden="true"
class="contribution-legend"
  >
  <span>
  Less
  </span>
  < span
class="contribution-legend-box contribution-cell--0"
  />
  <span
          class="contribution-legend-box contribution-cell--1"
  />
  <span
          class="contribution-legend-box contribution-cell--2"
  />
  <span
          class="contribution-legend-box contribution-cell--3"
  />
  <span
          class="contribution-legend-box contribution-cell--4"
  />
  <span>
  More
  </span>
  </div>
  </div>
  </div>
  </body>
 ❯ Object.getElementError node_modules / @testing - library / dom / dist / config.js: 37: 19
 ❯ node_modules / @testing - library / dom / dist / query - helpers.js: 76: 38
 ❯ node_modules / @testing - library / dom / dist / query - helpers.js: 52: 17
 ❯ node_modules / @testing - library / dom / dist / query - helpers.js: 95: 19
 ❯ src / components / ContributionGraph.test.tsx: 75: 19
73 | expect(await screen.findByText("12 contributions in the last year"…
  74 | expect(screen.getByRole("img", {
    name: "octocat's GitHub contribut…
     75| expect(screen.getByText("4 contributions on May 4, 2026")).toBeInT…
       |                   ^
    76 |   });
77 |

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1 / 1]⎯


 Test Files  1 failed | 33 passed(34)
      Tests  1 failed | 271 passed(272)
   Start at  01:01: 48
   Duration  7.33s(environment 67 %, setup 14 %, tests 10 %, import 7 %, transform 1 %, worker 1 %)

Environment  jsdom was created 34 times · 56.85s total, 67 % of tracked time
             create it once per worker with pool: 'vmThreads'(keeps per - file isolation) or isolate: false(shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

Stopped at Step 3 because npm run check exited with code 1. Here are the results so far:

Step 1 — getRankedBoard and invalidateBoard review & server tests(passed)

In
leaderboard.ts
  , invalidateBoard(store) increments cache.version and resets cache.ranked = null, cache.expiresAt = 0, and cache.inflight = null right after store.upsert(...).Because cache.inflight is cleared and cache.version is bumped, a new read after store.upsert cannot reuse an in -flight promise that started before the upsert.
In getRankedBoard, the finally block checks if (cache.version === version && joinInflight) cache.inflight = null;. Because invalidateBoard increments cache.version, an older promise's finally block cannot clear a newer cache.inflight promise.
npx vitest run src / server passed: 4 test files, 40 tests(18 in
    leaderboard.test.ts
  ).
  Step 2 — Pre - existing check on ContributionGraph.test.tsx(confirmed pre - existing)

Ran git stash, then npx vitest run src / components / ContributionGraph.test.tsx, then git stash pop.
With changes stashed,
  ContributionGraph.test.tsx
 still failed in the exact same way(5 passed, 1 failed: rendered "4 contributions on 4 May 2026" vs expected "4 contributions on May 4, 2026").
git stash pop restored only the edits in
  leaderboard.ts
and
leaderboard.test.ts
  .
  Step 3 — npm run check(failed at npm test)

npm run lint(eslint.): passed.
npm run typecheck(tsc - b): passed.
npm test(vitest run): 33 of 34 test files passed(271 of 272 tests passed); failed only on the same pre - existing test in
  ContributionGraph.test.tsx
    .
Because npm test failed with exit code 1, npm run check stopped before npm run test:bot and vite build.
No branch was created, nothing was committed or pushed, and no PR was opened.Let me know if you want me to proceed with Steps 4 and 5 despite the pre - existing ContributionGraph.test.tsx failure.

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

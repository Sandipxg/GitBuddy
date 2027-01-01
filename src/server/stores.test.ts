import { describe, expect, it } from "vitest";
import type { EntryInput } from "./leaderboard";
import { MemoryStore } from "./stores";

const START = Date.UTC(2026, 11, 18, 12, 0, 0);
const at = (ms: number) => new Date(START + ms);

function setup() {
  let now = START;
  const store = new MemoryStore(() => now);
  const advance = (ms: number) => (now += ms);
  return { store, advance };
}

const entry = (over: Partial<EntryInput> = {}): EntryInput => ({
  login: "alice",
  displayLogin: "Alice",
  name: null,
  avatarUrl: "https://avatars.example/alice",
  activeWeeks: 1,
  currentStreak: 1,
  longestStreak: 1,
  contributions: 1,
  commits: 1,
  prs: 0,
  reviews: 0,
  repos: 1,
  ...over,
});

describe("MemoryStore rank snapshots", () => {
  it("saves and updates snapshots for the same day", async () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    const store = new MemoryStore(() => now);

    await store.saveRankSnapshots("2026-12-24", [{ login: "Octocat", rank: 4, score: 70 }]);
    await store.saveRankSnapshots("2026-12-24", [{ login: "octocat", rank: 2, score: 80 }]);

    await expect(store.previousRankSnapshots("2026-12-25")).resolves.toEqual([
      { day: "2026-12-24", login: "octocat", rank: 2, score: 80 },
    ]);
  });

  it("uses the latest snapshot strictly before the requested day", async () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    const store = new MemoryStore(() => now);

    await store.saveRankSnapshots("2026-12-23", [{ login: "octocat", rank: 5, score: 60 }]);
    await store.saveRankSnapshots("2026-12-24", [{ login: "octocat", rank: 3, score: 70 }]);

    await expect(store.previousRankSnapshots("2026-12-25")).resolves.toEqual([
      { day: "2026-12-24", login: "octocat", rank: 3, score: 70 },
    ]);
    await expect(store.previousRankSnapshots("2026-12-24")).resolves.toEqual([
      { day: "2026-12-23", login: "octocat", rank: 5, score: 60 },
    ]);
  });

  it("returns no previous snapshots when none exist", async () => {
    const now = Date.parse("2026-12-25T12:00:00Z");
    const store = new MemoryStore(() => now);

    await expect(store.previousRankSnapshots("2026-12-25")).resolves.toEqual([]);
  });

  it("deletes snapshots older than the retention boundary", async () => {
    const now = Date.parse("2026-12-26T12:00:00Z");
    const store = new MemoryStore(() => now);

    await store.saveRankSnapshots("2026-10-25", [{ login: "old-user", rank: 9, score: 40 }]);
    await store.saveRankSnapshots("2026-10-26", [{ login: "kept-user", rank: 1, score: 90 }]);

    await store.deleteRankSnapshotsBefore("2026-10-26");

    await expect(store.previousRankSnapshots("2026-10-27")).resolves.toEqual([
      { day: "2026-10-26", login: "kept-user", rank: 1, score: 90 },
    ]);
  });
});

describe("MemoryStore.hit", () => {
  it("counts up inside a window and starts again at 1 once it is over", async () => {
    const { store, advance } = setup();
    expect(await store.hit("k", 60)).toBe(1);
    advance(59_999);
    expect(await store.hit("k", 60)).toBe(2);
    advance(1); // exactly windowSec after the first hit
    expect(await store.hit("k", 60)).toBe(1);
    expect(await store.hit("k", 60)).toBe(2);
  });

  it("counts each key on its own", async () => {
    const { store } = setup();
    await store.hit("a", 60);
    await store.hit("a", 60);
    expect(await store.hit("b", 60)).toBe(1);
  });
});

describe("MemoryStore.block", () => {
  it("keeps the later of two block times, in either order", async () => {
    const { store } = setup();
    await store.block("later-first", at(2000), "x");
    await store.block("later-first", at(1000), "x");
    await store.block("later-last", at(1000), "x");
    await store.block("later-last", at(2000), "x");
    expect(await store.blockedUntil("later-first")).toEqual(at(2000));
    expect(await store.blockedUntil("later-last")).toEqual(at(2000));
  });

  it("is null when never blocked and once the block is over", async () => {
    const { store, advance } = setup();
    expect(await store.blockedUntil("ip")).toBeNull();
    await store.block("ip", at(1000), "x");
    advance(999);
    expect(await store.blockedUntil("ip")).toEqual(at(1000));
    advance(1);
    expect(await store.blockedUntil("ip")).toBeNull();
  });
});

describe("MemoryStore.upsert", () => {
  it("counts checks and keeps firstCheckedAt when the same login comes back", async () => {
    const { store, advance } = setup();
    await store.upsert(entry());
    advance(5000);
    await store.upsert(entry({ commits: 9 }));
    expect(await store.all()).toEqual([
      { ...entry({ commits: 9 }), checks: 2, firstCheckedAt: at(0).toISOString(), lastCheckedAt: at(5000).toISOString() },
    ]);
  });
});

describe("MemoryStore.cleanup", () => {
  it("drops expired counters and blocks and keeps the live ones", async () => {
    const { store, advance } = setup();
    // An expired record already reads as absent, so only the stored maps show whether it was dropped.
    const { counters, blocks } = store as unknown as Record<"counters" | "blocks", Map<string, unknown>>;
    await store.hit("old", 1);
    await store.hit("live", 60);
    await store.block("old-ip", at(1000), "x");
    await store.block("live-ip", at(60_000), "x");
    advance(1000);
    await store.cleanup();
    expect([...counters.keys()]).toEqual(["live"]);
    expect([...blocks.keys()]).toEqual(["live-ip"]);
    expect(await store.hit("live", 60)).toBe(2);
    expect(await store.blockedUntil("live-ip")).toEqual(at(60_000));
  });
});

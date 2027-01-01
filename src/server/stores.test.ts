import { describe, expect, it } from "vitest";
import { MemoryStore } from "./stores";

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

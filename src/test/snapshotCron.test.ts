// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET } from "../../api/cron/snapshot";
import { getStore } from "../../api/leaderboard";
import { MemoryStore } from "../server/stores";

const ENV_KEYS = ["VERCEL", "VERCEL_ENV", "DATABASE_URL", "CRON_SECRET"];
const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

beforeAll(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  process.env.CRON_SECRET = "local-cron-secret";
});

afterAll(() => {
  for (const key of ENV_KEYS) {
    const value = saved[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("snapshot cron endpoint", () => {
  it("rejects requests without the cron secret", async () => {
    const response = await GET(new Request("https://gitbuddy.test/api/cron/snapshot"));

    expect(response.status).toBe(401);
    await expect(getStore()!.previousRankSnapshots("9999-01-01")).resolves.toEqual([]);
  });

  it("rejects an incorrect cron secret without writing", async () => {
    const response = await GET(new Request("https://gitbuddy.test/api/cron/snapshot", { headers: { authorization: "Bearer wrong-secret" } }));

    expect(response.status).toBe(401);
    await expect(getStore()!.previousRankSnapshots("9999-01-01")).resolves.toEqual([]);
  });

  it("rejects requests when CRON_SECRET is not configured", async () => {
    const previous = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      const response = await GET(new Request("https://gitbuddy.test/api/cron/snapshot", { headers: { authorization: "Bearer local-cron-secret" } }));

      expect(response.status).toBe(401);
      await expect(getStore()!.previousRankSnapshots("9999-01-01")).resolves.toEqual([]);
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = previous;
    }
  });

  it("saves the current ranked board using the memory store", async () => {
    const store = getStore();
    expect(store).toBeInstanceOf(MemoryStore);
    await store!.upsert({
      login: "octocat",
      displayLogin: "octocat",
      name: null,
      avatarUrl: "https://avatars.example/octocat",
      activeWeeks: 10,
      currentStreak: 2,
      longestStreak: 4,
      contributions: 20,
      commits: 10,
      prs: 2,
      reviews: 1,
      repos: 2,
    });

    const response = await GET(
      new Request("https://gitbuddy.test/api/cron/snapshot", { headers: { authorization: "Bearer local-cron-secret" } }),
    );
    const body = (await response.json()) as { saved: number; retentionDays: number };

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ saved: 1, retentionDays: 60 });
    await expect(store!.previousRankSnapshots("9999-01-01")).resolves.toHaveLength(1);
  });
});

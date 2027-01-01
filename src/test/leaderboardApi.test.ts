// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const ENV_KEYS = ["VERCEL", "VERCEL_ENV", "DATABASE_URL", "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "BETTER_AUTH_SECRET", "LEADERBOARD_SALT"];
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

async function load(env: Record<string, string | undefined>) {
  for (const k of ENV_KEYS) delete process.env[k];
  Object.assign(process.env, env);
  vi.resetModules();
  return import("../../api/leaderboard");
}

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://gitbuddy.test/api/leaderboard", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("leaderboard API", () => {
  it("requires GitHub sign-in to check a rank on Vercel, ignoring a typed username", async () => {
    const api = await load({ VERCEL: "1", VERCEL_ENV: "preview" });
    const res = await api.POST(post({ username: "octocat" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: "sign_in_required" });
  });

  it("ranks a typed username only with that user's own GitHub token", async () => {
    const api = await load({ VERCEL: "1", VERCEL_ENV: "preview" });
    const graphql = vi.fn(async () =>
      Response.json({
        data: {
          viewer: { login: "Sandipxg" },
          user: {
            login: "Sandipxg",
            name: null,
            avatarUrl: "https://avatars.githubusercontent.com/u/1",
            year: {
              totalCommitContributions: 5,
              totalPullRequestContributions: 1,
              totalPullRequestReviewContributions: 0,
              totalRepositoriesWithContributedCommits: 1,
              contributionCalendar: { totalContributions: 6, weeks: [] },
            },
            month: {
              totalCommitContributions: 4,
              totalPullRequestContributions: 1,
              totalPullRequestReviewContributions: 0,
              totalRepositoriesWithContributedCommits: 1,
              contributionCalendar: { totalContributions: 5 },
            },
            week: {
              totalCommitContributions: 2,
              totalPullRequestContributions: 1,
              totalPullRequestReviewContributions: 0,
              totalRepositoriesWithContributedCommits: 1,
              contributionCalendar: { totalContributions: 3 },
            },
          },
        },
      }),
    );
    vi.stubGlobal("fetch", graphql);
    try {
      const auth = { authorization: "Bearer gho_test", "x-forwarded-for": "9.9.9.9" };
      const other = await api.POST(post({ username: "torvalds" }, auth));
      expect(other.status).toBe(403);
      expect(await other.json()).toMatchObject({ error: "token_mismatch" });
      const own = await api.POST(post({ username: "sandipxg" }, auth));
      expect(own.status).toBe(200);
<<<<<<< HEAD
      expect(await own.json()).toMatchObject({ entry: { login: "sandipxg", rank: 1 } });

      const weekRes = await api.GET(new Request("https://gitbuddy.test/api/leaderboard?period=week"));
      expect(weekRes.status).toBe(200);
      expect(await weekRes.json()).toMatchObject({ total: 1, top: [{ login: "sandipxg", rank: 1, commits: 2 }] });

      const monthRes = await api.GET(new Request("https://gitbuddy.test/api/leaderboard?period=month"));
      expect(monthRes.status).toBe(200);
      expect(await monthRes.json()).toMatchObject({ total: 1, top: [{ login: "sandipxg", rank: 1, commits: 4 }] });
=======
      const result = await own.json();
      expect(result).toMatchObject({ entry: { login: "sandipxg", rank: 1 }, newBadges: [] });
      expect(result.awards).toContainEqual({ id: "pull-requests", tier: 1, earnedAt: null });
      const board = await api.GET(new Request("https://gitbuddy.test/api/leaderboard?user=Sandipxg"));
      expect((await board.json()).awards).toEqual(result.awards);
>>>>>>> upstream/Contributors-branch
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("answers 503 in production without a database", async () => {
    const api = await load({ VERCEL: "1", VERCEL_ENV: "production" });
    const get = await api.GET(new Request("https://gitbuddy.test/api/leaderboard"));
    expect(get.status).toBe(503);
    expect(await get.json()).toMatchObject({ error: "not_configured" });
  });

  it("serves an empty board from memory in development and validates period", async () => {
    const api = await load({});
    const res = await api.GET(new Request("https://gitbuddy.test/api/leaderboard?limit=5"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ top: [], total: 0 });
    expect(res.headers.get("cache-control")).toContain("s-maxage=10");

    for (const period of ["week", "month", "year"]) {
      const ok = await api.GET(new Request(`https://gitbuddy.test/api/leaderboard?period=${period}`));
      expect(ok.status).toBe(200);
    }

    const bad = await api.GET(new Request("https://gitbuddy.test/api/leaderboard?period=quarter"));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "invalid_period" });
  });

  it("accepts a league in any case and refuses an unknown one", async () => {
    const api = await load({});
    const get = (q: string) => api.GET(new Request(`https://gitbuddy.test/api/leaderboard?league=${q}`));
    expect((await get("Comet")).status).toBe(200);
    expect((await get("")).status).toBe(200);
    const bad = await get("gold");
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "invalid_league" });
    expect(bad.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects other methods", async () => {
    const api = await load({});
    const res = await api.handle(new Request("https://gitbuddy.test/api/leaderboard", { method: "DELETE" }));
    expect(res.status).toBe(405);
  });

  it("hashes IPs with the salt and never returns the raw address", async () => {
    const api = await load({ LEADERBOARD_SALT: "pepper" });
    const req = (ip: string) => new Request("https://x.test", { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } });
    const a = api.ipHash(req("203.0.113.7"));
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(a).not.toContain("203.0.113.7");
    expect(api.ipHash(req("203.0.113.7"))).toBe(a);
    expect(api.ipHash(req("203.0.113.8"))).not.toBe(a);
  });
});

describe("leaderboard API daily limit", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is not used up by requests with someone else's or a made-up token", async () => {
    const api = await load({ VERCEL: "1", VERCEL_ENV: "preview" });
    // Fake GitHub: the token decides who `viewer` is; a made-up token gets 401.
    vi.stubGlobal("fetch", async (_url: string, init: { headers: Record<string, string> }) => {
      const token = init.headers.Authorization;
      if (token === "Bearer made-up") return new Response("{}", { status: 401 });
      return Response.json({
        data: {
          viewer: { login: token === "Bearer own" ? "victim" : "stranger" },
          user: {
            login: "victim",
            name: null,
            avatarUrl: "https://avatars.githubusercontent.com/u/1",
            year: {
              totalCommitContributions: 1,
              totalPullRequestContributions: 0,
              totalPullRequestReviewContributions: 0,
              totalRepositoriesWithContributedCommits: 1,
              contributionCalendar: { totalContributions: 1, weeks: [] },
            },
            month: {
              totalCommitContributions: 1,
              totalPullRequestContributions: 0,
              totalPullRequestReviewContributions: 0,
              totalRepositoriesWithContributedCommits: 1,
              contributionCalendar: { totalContributions: 1 },
            },
            week: {
              totalCommitContributions: 1,
              totalPullRequestContributions: 0,
              totalPullRequestReviewContributions: 0,
              totalRepositoriesWithContributedCommits: 1,
              contributionCalendar: { totalContributions: 1 },
            },
          },
        },
      });
    });
    const check = (token: string, ip: string) =>
      api.POST(post({ username: "victim" }, { authorization: `Bearer ${token}`, "x-forwarded-for": ip }));

    for (let i = 0; i < 3; i++) expect((await check("made-up", "203.0.113.9")).status).toBe(401);
    for (let i = 0; i < 3; i++) expect((await check("stranger", "203.0.113.10")).status).toBe(403);
    const own = await check("own", "198.51.100.7");
    expect(own.status).toBe(200);
    expect(await own.json()).toMatchObject({ checksLeft: 2 });
  });
});

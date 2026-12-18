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

  it("answers 503 in production without a database", async () => {
    const api = await load({ VERCEL: "1", VERCEL_ENV: "production" });
    const get = await api.GET(new Request("https://gitbuddy.test/api/leaderboard"));
    expect(get.status).toBe(503);
    expect(await get.json()).toMatchObject({ error: "not_configured" });
  });

  it("serves an empty board from memory in development", async () => {
    const api = await load({});
    const res = await api.GET(new Request("https://gitbuddy.test/api/leaderboard?limit=5"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ top: [], total: 0 });
    expect(res.headers.get("cache-control")).toContain("s-maxage=10");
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

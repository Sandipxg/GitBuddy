// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "../../api/card";

const ENV_KEYS = ["VERCEL", "VERCEL_ENV", "DATABASE_URL", "LEADERBOARD_SALT"];
const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

beforeAll(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

afterAll(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    const value = saved[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const get = (query: string) => new Request(`https://gitbuddy.test/api/card?${query}`);

describe("README rank card API", () => {
  it("returns a 400 SVG for an invalid username", async () => {
    const response = await GET(get("user=bad%20name!"));
    const body = await response.text();

    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(body).toContain("<svg");
  });

  it("returns an unranked-user card with a five-minute cache", async () => {
    const response = await GET(get("user=octocat"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain("@octocat isn't on the board yet");
    expect(response.headers.get("cache-control")).toContain("max-age=300");
  });

  it("renders the light theme with a white background", async () => {
    const response = await GET(get("user=octocat&theme=light"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain('<rect width="480" height="144" fill="#ffffff"/>');
  });

  it("renders the transparent theme without a background fill", async () => {
    const response = await GET(get("user=octocat&theme=transparent"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).not.toContain('<rect width="480" height="144" fill=');
  });

  it("renders the high-contrast theme with a black background", async () => {
    const response = await GET(get("user=octocat&theme=high-contrast"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain('<rect width="480" height="144" fill="#000000"/>');
  });

  it("falls back to dark for an unknown theme", async () => {
    const response = await GET(get("user=octocat&theme=neon"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain('<rect width="480" height="144" fill="#141418"/>');
  });

  it("sets the SVG content type and security header on a successful response", async () => {
    const response = await GET(get("user=octocat"));

    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");

  });
});

describe("card API", () => {
  it("needs sign-in to save card settings", async () => {
    vi.resetModules();
    const api = await import("../../api/card");
    const res = await api.POST(new Request("https://gitbuddy.test/api/card", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prefs: { color: "pink" } }) }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: "sign_in_required" });
  });

  it("returns default settings for someone who never customized", async () => {
    vi.resetModules();
    const api = await import("../../api/card");
    const res = await api.GET(new Request("https://gitbuddy.test/api/card?user=octocat&format=prefs"));
    expect(await res.json()).toEqual({ color: "league", theme: "dark", badges: null, stats: true });
  });
});

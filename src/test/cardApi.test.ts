// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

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

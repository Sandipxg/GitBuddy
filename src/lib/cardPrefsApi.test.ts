import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CARD_PREFS } from "../server/cardPrefs";
import { saveCardPrefs } from "./cardPrefsApi";

const fallback = "Couldn't save your card. Please try again.";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("saveCardPrefs", () => {
  it("posts the preferences and returns the server's saved values", async () => {
    const prefs = { ...DEFAULT_CARD_PREFS, stats: false };
    const saved = { ...prefs, color: "blue" };
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ prefs: saved }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(saveCardPrefs(prefs)).resolves.toEqual(saved);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/card", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefs }),
    });
  });

  it("uses the server message on failure", async () => {
    const message = "Please sign in again.";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ message }, { status: 401 })));
    await expect(saveCardPrefs(DEFAULT_CARD_PREFS)).rejects.toThrow(message);
  });

  it.each([
    ["non-JSON error", new Response("Unavailable", { status: 503 })],
    ["error without a message", Response.json({}, { status: 500 })],
    ["success without preferences", Response.json({})],
  ] as const)("uses the fallback for a %s", async (_, response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    await expect(saveCardPrefs(DEFAULT_CARD_PREFS)).rejects.toThrow(fallback);
  });
});

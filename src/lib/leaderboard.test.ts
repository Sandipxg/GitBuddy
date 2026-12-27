import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBoard, LeaderboardApiError, readmeSnippet } from "./leaderboard";

afterEach(() => {
  vi.restoreAllMocks();
  // restoreAllMocks doesn't undo vi.stubGlobal, so put the real fetch back too.
  vi.unstubAllGlobals();
});

describe("readmeSnippet", () => {
  it("builds a dark-theme rank card by default", () => {
    expect(readmeSnippet("octocat")).toBe(
      "[![GitBuddy rank](https://gitbuddy-project.vercel.app/api/card?user=octocat)](https://gitbuddy-project.vercel.app/leaderboard)",
    );
  });

  it("adds the light theme query parameter", () => {
    expect(readmeSnippet("octocat", "light")).toBe(
      "[![GitBuddy rank](https://gitbuddy-project.vercel.app/api/card?user=octocat&theme=light)](https://gitbuddy-project.vercel.app/leaderboard)",
    );
  });

  it("URL-encodes unusual logins", () => {
    expect(readmeSnippet("octo cat/test")).toContain("user=octo%20cat%2Ftest");
  });
});

describe("fetchBoard", () => {
  it("requests the default board limit", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ top: [], total: 0 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchBoard()).resolves.toEqual({ top: [], total: 0 });
    expect(fetchMock).toHaveBeenCalledWith("/api/leaderboard?limit=50", { signal: undefined });
  });

  it("adds and encodes the user query parameter", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ top: [], total: 0, me: null }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchBoard(50, "octo cat/test");
    expect(fetchMock).toHaveBeenCalledWith("/api/leaderboard?limit=50&user=octo%20cat%2Ftest", { signal: undefined });
  });

  it("adds the league to the request", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ top: [], total: 0 })));
    vi.stubGlobal("fetch", fetchMock);
    await fetchBoard(50, null, undefined, "comet");
    expect(fetchMock).toHaveBeenCalledWith("/api/leaderboard?limit=50&league=comet", { signal: undefined });
  });

  it("turns a non-OK JSON response into LeaderboardApiError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "not_configured", message: "Leaderboard unavailable" }), { status: 503 }),
      ),
    );

    const error = await fetchBoard().catch((value: unknown) => value);

    expect(error).toBeInstanceOf(LeaderboardApiError);
    expect(error).toMatchObject({
      status: 503,
      code: "not_configured",
      message: "Leaderboard unavailable",
    });
  });

  it("uses a fallback for a non-OK non-JSON response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 })));

    const error = await fetchBoard().catch((value: unknown) => value);

    expect(error).toBeInstanceOf(LeaderboardApiError);
    expect(error).toMatchObject({
      status: 502,
      code: "unknown",
      message: "The leaderboard returned an error (502).",
    });
  });
});

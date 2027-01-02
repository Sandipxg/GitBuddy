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
      new Response(JSON.stringify({ top: [], total: 0, me: null, awards: [] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchBoard(50, "octo cat/test")).resolves.toEqual({ top: [], total: 0, me: null, awards: [] });
    expect(fetchMock).toHaveBeenCalledWith("/api/leaderboard?limit=50&user=octo%20cat%2Ftest", { signal: undefined });
  });

  it("adds the league to the request", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ top: [], total: 0 })));
    vi.stubGlobal("fetch", fetchMock);
    await fetchBoard(50, null, undefined, "comet");
    expect(fetchMock).toHaveBeenCalledWith("/api/leaderboard?limit=50&league=comet", { signal: undefined });
  });

  it("adds week/month period to the request, omits year, and composes with user and league", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ top: [], total: 0 })));
    vi.stubGlobal("fetch", fetchMock);

    await fetchBoard(50, null, undefined, null, "year");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/leaderboard?limit=50", { signal: undefined });

    await fetchBoard(50, null, undefined, null, "week");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/leaderboard?limit=50&period=week", { signal: undefined });

    await fetchBoard(25, "octocat", undefined, "nova", "month");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/leaderboard?limit=25&user=octocat&league=nova&period=month", { signal: undefined });
  });

  it("preserves movement values returned by the leaderboard API", async () => {
    const board = {
      top: [
        { login: "alice", rank: 1, movement: 2 },
        { login: "bob", rank: 2, movement: -1 },
        { login: "carol", rank: 3, movement: null },
      ],
      total: 3,
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(board), { status: 200 })));

    await expect(fetchBoard()).resolves.toMatchObject({
      top: [
        { login: "alice", movement: 2 },
        { login: "bob", movement: -1 },
        { login: "carol", movement: null },
      ],
    });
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

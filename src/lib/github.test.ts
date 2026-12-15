import { describeError, fetchProfile, GitHubApiError, normalizeUsername, parseRateLimit, searchIssues } from "./github";

function jsonResponse(body: unknown, init: ResponseInit & { headers?: Record<string, string> } = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json", ...init.headers },
  });
}

describe("normalizeUsername", () => {
  it.each([
    ["octocat", "octocat"],
    ["  @octocat ", "octocat"],
    ["https://github.com/octocat", "octocat"],
    ["github.com/octo-cat/", "octo-cat"],
    ["https://github.com/octocat?tab=repositories", "octocat"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeUsername(input)).toBe(expected);
  });

  it.each(["", "-bad", "bad-", "a--b", "has space", "x".repeat(40), "../etc"])("rejects %j", (input) => {
    expect(normalizeUsername(input)).toBeNull();
  });
});

describe("parseRateLimit", () => {
  it("reads headers", () => {
    const h = new Headers({ "x-ratelimit-limit": "60", "x-ratelimit-remaining": "0", "x-ratelimit-reset": "100" });
    expect(parseRateLimit(h)).toEqual({ limit: 60, remaining: 0, resetAt: 100_000 });
    expect(parseRateLimit(new Headers())).toBeNull();
  });
});

describe("fetchProfile", () => {
  it("paginates repositories based on public_repos and sends the token", async () => {
    const calls: { url: string; auth: string | null }[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, auth: new Headers(init?.headers).get("authorization") });
      if (u.endsWith("/users/octocat")) return jsonResponse({ login: "octocat", public_repos: 150, followers: 1 });
      const page = Number(new URL(u).searchParams.get("page"));
      const count = page === 1 ? 100 : 50;
      return jsonResponse(Array.from({ length: count }, (_, i) => ({ id: page * 1000 + i })));
    });

    const profile = await fetchProfile("@octocat", { token: "abc", fetchImpl: fetchImpl as typeof fetch });

    expect(profile.repos).toHaveLength(150);
    expect(profile.reposTruncated).toBe(false);
    expect(calls).toHaveLength(3);
    expect(calls.every((c) => c.auth === "Bearer abc")).toBe(true);
  });

  it("marks very large accounts as truncated", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.endsWith("/users/big")) return jsonResponse({ login: "big", public_repos: 900, followers: 0 });
      return jsonResponse([{ id: Math.random() }]);
    });
    const profile = await fetchProfile("big", { fetchImpl: fetchImpl as typeof fetch });
    expect(profile.reposTruncated).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1 + 5);
  });

  it("throws not_found for unknown users", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ message: "Not Found" }, { status: 404 }));
    await expect(fetchProfile("nobody", { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: "not_found",
    });
  });

  it("throws rate_limited with reset info and reports rate limit", async () => {
    const onRateLimit = vi.fn();
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        { message: "API rate limit exceeded" },
        {
          status: 403,
          headers: { "x-ratelimit-limit": "60", "x-ratelimit-remaining": "0", "x-ratelimit-reset": "2000000000" },
        },
      ),
    );
    const err = await fetchProfile("someone", { fetchImpl: fetchImpl as typeof fetch, onRateLimit }).catch((e) => e);
    expect(err).toBeInstanceOf(GitHubApiError);
    expect(err.kind).toBe("rate_limited");
    expect(err.rateLimit.resetAt).toBe(2_000_000_000_000);
    expect(onRateLimit).toHaveBeenCalled();
    expect(describeError(err)).toMatch(/resets in about/);
  });

  it("treats GitHub's secondary (burst) limit as rate_limited without a reset time", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        { message: "You have exceeded a secondary rate limit." },
        { status: 403, headers: { "x-ratelimit-limit": "30", "x-ratelimit-remaining": "25", "x-ratelimit-reset": "2000000000" } },
      ),
    );
    const err = await searchIssues("is:issue", { fetchImpl: fetchImpl as typeof fetch }).catch((e) => e);
    expect(err.kind).toBe("rate_limited");
    expect(err.rateLimit).toBeNull();
    expect(describeError(err)).toMatch(/Wait a minute/);
  });

  it("does not let the search bucket overwrite the core rate-limit pill", async () => {
    const onRateLimit = vi.fn();
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        { total_count: 1, items: [{ id: 1, number: 7, title: "t", html_url: "u", repository_url: "https://api.github.com/repos/o/r", labels: [{ name: "good first issue" }], comments: 0, created_at: "2026-01-01T00:00:00Z" }] },
        { headers: { "x-ratelimit-limit": "10", "x-ratelimit-remaining": "9", "x-ratelimit-reset": "1", "x-ratelimit-resource": "search" } },
      ),
    );
    const res = await searchIssues("q", { fetchImpl: fetchImpl as typeof fetch, onRateLimit });
    expect(res.items[0]).toMatchObject({ repo: "o/r", labels: ["good first issue"], number: 7 });
    expect(onRateLimit).not.toHaveBeenCalled();
  });

  it("rejects invalid usernames without a request", async () => {
    const fetchImpl = vi.fn();
    await expect(fetchProfile("not valid", { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: "invalid",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("maps network failures", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(fetchProfile("x", { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: "network",
    });
  });
});

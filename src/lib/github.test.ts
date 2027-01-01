import { summarizeEvent } from "./activity";
import {
  CONTRIBUTION_META_REPOS,
  describeError,
  fetchAllRepos,
  fetchCollaboration,
  fetchCommitActivity,
  fetchContributions,
  fetchEvents,
  fetchProfile,
  fetchRateLimit,
  fetchRepoInsights,
  fetchUser,
  getNextIssueSearchPage,
  GitHubApiError,
  ISSUE_SEARCH_PER_PAGE,
  MAX_REPOS,
  normalizeUsername,
  parseRateLimit,
  parseRetryAfter,
  SEARCH_MAX_RESULTS,
  searchIssues,
  searchRepositories,
} from "./github";
import { clearValidatorCache } from "./validatorCache";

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

describe("searchRepositories", () => {
  it("sends the requested search parameters and maps repository results defensively", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const parsed = new URL(String(url));
      expect(parsed.pathname).toBe("/search/repositories");
      expect(parsed.searchParams.get("q")).toBe("topic:typescript");
      expect(parsed.searchParams.get("sort")).toBe("updated");
      expect(parsed.searchParams.get("order")).toBe("desc");
      expect(parsed.searchParams.get("per_page")).toBe("24");
      return jsonResponse({
        total_count: 1,
        items: [
          {
            id: 7,
            full_name: "octocat/project",
            html_url: "https://github.com/octocat/project",
            owner: { login: "octocat", avatar_url: "avatar" },
            topics: ["one", "two", "three", "four", "five"],
            stargazers_count: 8,
          },
        ],
      });
    });

    const result = await searchRepositories("topic:typescript", "updated", { fetchImpl: fetchImpl as typeof fetch });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      total: 1,
      items: [
        {
          id: 7,
          full_name: "octocat/project",
          html_url: "https://github.com/octocat/project",
          description: null,
          owner: { login: "octocat", avatar_url: "avatar" },
          language: null,
          topics: ["one", "two", "three", "four"],
          stargazers_count: 8,
          forks_count: 0,
          open_issues_count: 0,
          pushed_at: null,
        },
      ],
    });
  });
});

describe("searchIssues", () => {
  it("maps repository URLs and string/object labels, dropping empty names", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const parsed = new URL(String(url));
      expect(parsed.pathname).toBe("/search/issues");
      expect(parsed.searchParams.get("q")).toBe("org:octo");
      expect(parsed.searchParams.get("sort")).toBe("updated");
      expect(parsed.searchParams.get("order")).toBe("asc");
      expect(parsed.searchParams.get("per_page")).toBe("30");
      return jsonResponse({
        total_count: 1,
        items: [
          {
            id: 1,
            number: 42,
            title: "Add tests",
            html_url: "https://github.com/octo/project/issues/42",
            repository_url: "https://api.github.com/repos/octo/project",
            labels: ["help wanted", { name: "bug" }, { name: "" }, {}],
            comments: 3,
            created_at: "2026-01-02T03:04:05Z",
          },
        ],
      });
    });

    const result = await searchIssues("org:octo", { fetchImpl: fetchImpl as typeof fetch }, { sort: "updated", order: "asc" });

    expect(result).toEqual({
      total: 1,
      items: [
        {
          id: 1,
          number: 42,
          title: "Add tests",
          html_url: "https://github.com/octo/project/issues/42",
          repo: "octo/project",
          labels: ["help wanted", "bug"],
          comments: 3,
          created_at: "2026-01-02T03:04:05Z",
        },
      ],
    });
  });

  it("defaults to page=1 and encodes explicit page numbers while preserving query, sort and order", async () => {
    const requested: URL[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      requested.push(new URL(String(url)));
      return jsonResponse({ total_count: 100, items: [] });
    });

    await searchIssues("label:gssoc", { fetchImpl: fetchImpl as typeof fetch }, { sort: "comments", order: "asc" });
    await searchIssues("label:gssoc", { fetchImpl: fetchImpl as typeof fetch }, { sort: "comments", order: "asc", page: 3 });
    await searchIssues("label:gssoc", { fetchImpl: fetchImpl as typeof fetch }, { sort: "comments", order: "asc", page: 0 });

    expect(requested.map((u) => u.searchParams.get("page"))).toEqual(["1", "3", "1"]);
    for (const u of requested) {
      expect(u.searchParams.get("q")).toBe("label:gssoc");
      expect(u.searchParams.get("sort")).toBe("comments");
      expect(u.searchParams.get("order")).toBe("asc");
      expect(u.searchParams.get("per_page")).toBe(String(ISSUE_SEARCH_PER_PAGE));
    }
  });

  it("allows page 34 within the 1,000-result cap and blocks inaccessible page 35 without fetching", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ total_count: 2500, items: [] }));

    await searchIssues("label:gssoc", { fetchImpl: fetchImpl as typeof fetch }, { page: 34 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    await expect(searchIssues("label:gssoc", { fetchImpl: fetchImpl as typeof fetch }, { page: 35 })).rejects.toMatchObject({
      kind: "invalid",
      status: 422,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("keeps different search pages distinct in the scheduler and validator cache and preserves incomplete/perPage", async () => {
    clearValidatorCache();
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const page = Number(new URL(String(url)).searchParams.get("page"));
      return jsonResponse(
        {
          total_count: 60,
          incomplete_results: page === 2,
          items: [
            {
              id: page * 100,
              number: page,
              title: `Page ${page} issue`,
              html_url: `https://github.com/octo/proj/issues/${page}`,
              repository_url: "https://api.github.com/repos/octo/proj",
              labels: [],
              comments: 0,
              created_at: "2026-01-01T00:00:00Z",
            },
          ],
        },
        { headers: { etag: `W/"page-${page}"` } },
      );
    });

    const [p1, p2] = await Promise.all([
      searchIssues("label:gssoc", { token: "abc", fetchImpl: fetchImpl as typeof fetch }, { page: 1, perPage: 15 }),
      searchIssues("label:gssoc", { token: "abc", fetchImpl: fetchImpl as typeof fetch }, { page: 2, perPage: 15 }),
    ]);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(p1.items[0].id).toBe(100);
    expect(p1.incomplete).toBeUndefined();
    expect(p2.items[0].id).toBe(200);
    expect(p2.incomplete).toBe(true);
    expect(new URL(String(fetchImpl.mock.calls[0][0])).searchParams.get("per_page")).toBe("15");
    expect(new URL(String(fetchImpl.mock.calls[1][0])).searchParams.get("per_page")).toBe("15");
  });

  it("handles primary search rate limit, secondary rate limit with Retry-After, HTTP 429, and non-rate-limit 403", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    try {
      const primaryFetch = vi.fn(async () =>
        jsonResponse(
          { message: "API rate limit exceeded" },
          {
            status: 403,
            headers: {
              "x-ratelimit-resource": "search",
              "x-ratelimit-limit": "30",
              "x-ratelimit-remaining": "0",
              "x-ratelimit-reset": String(Math.floor((Date.now() + 120_000) / 1000)),
            },
          },
        ),
      );
      const primaryErr = await searchIssues("q", { fetchImpl: primaryFetch as typeof fetch }).catch((e) => e);
      expect(primaryErr).toMatchObject({ kind: "rate_limited", status: 403, resource: "search" });
      expect(describeError(primaryErr)).toBe("GitHub's search rate limit was reached. It resets in about 2 minutes.");

      const secondaryFetch = vi.fn(async () =>
        jsonResponse(
          { message: "You have exceeded a secondary rate limit." },
          {
            status: 403,
            headers: {
              "x-ratelimit-resource": "search",
              "x-ratelimit-limit": "30",
              "x-ratelimit-remaining": "22",
              "x-ratelimit-reset": String(Math.floor((Date.now() + 60_000) / 1000)),
              "retry-after": "45",
            },
          },
        ),
      );
      const secondaryPromise = searchIssues("q", { fetchImpl: secondaryFetch as typeof fetch }).catch((e) => e);
      await vi.advanceTimersByTimeAsync(10_000);
      const secondaryErr = await secondaryPromise;
      expect(secondaryFetch).toHaveBeenCalledTimes(2);
      expect(secondaryErr).toMatchObject({ kind: "rate_limited", status: 403, resource: "search" });
      expect(secondaryErr.rateLimit?.resetAt).toBe(Date.now() + 45_000);
      expect(describeError(secondaryErr)).toContain("search rate limit");

      const tooManyFetch = vi.fn(async () =>
        jsonResponse({ message: "Too Many Requests" }, { status: 429, headers: { "retry-after": "60" } }),
      );
      const tooManyPromise = searchIssues("q", { fetchImpl: tooManyFetch as typeof fetch }).catch((e) => e);
      await vi.advanceTimersByTimeAsync(10_000);
      const tooManyErr = await tooManyPromise;
      expect(tooManyFetch).toHaveBeenCalledTimes(2);
      expect(tooManyErr).toMatchObject({ kind: "rate_limited", status: 429, resource: "search" });
      expect(tooManyErr.rateLimit?.resetAt).toBe(Date.now() + 60_000);
      expect(describeError(tooManyErr)).toBe("GitHub's search rate limit was reached. It resets in about 1 minute.");

      const tooManyNoHeadersFetch = vi.fn(async () =>
        jsonResponse({ message: "Too Many Requests" }, { status: 429 }),
      );
      const tooManyNoHeadersErr = await searchIssues("q", { fetchImpl: tooManyNoHeadersFetch as typeof fetch }).catch((e) => e);
      expect(tooManyNoHeadersErr).toMatchObject({ kind: "rate_limited", status: 429, resource: "search", rateLimit: null });
      expect(describeError(tooManyNoHeadersErr)).toBe("GitHub's search rate limit was reached.");

      const authErrFetch = vi.fn(async () =>
        jsonResponse(
          { message: "Resource not accessible by integration" },
          {
            status: 403,
            headers: { "x-ratelimit-limit": "30", "x-ratelimit-remaining": "29", "x-ratelimit-reset": "2000000000" },
          },
        ),
      );
      const authErr = await searchIssues("q", { fetchImpl: authErrFetch as typeof fetch }).catch((e) => e);
      expect(authErr).toMatchObject({ kind: "unknown", status: 403 });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("getNextIssueSearchPage", () => {
  const makePage = (count: number, total: number) => ({
    total,
    items: Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      number: i + 1,
      title: `Issue ${i + 1}`,
      html_url: `https://github.com/o/r/issues/${i + 1}`,
      repo: "o/r",
      labels: [],
      comments: 0,
      created_at: "2026-01-01T00:00:00Z",
    })),
  });

  it("returns the next page only when more accessible results remain", () => {
    expect(getNextIssueSearchPage(makePage(30, 61), 1)).toBe(2);
    expect(getNextIssueSearchPage(makePage(30, 61), 2)).toBe(3);
    expect(getNextIssueSearchPage(makePage(1, 61), 3)).toBeUndefined();
    expect(getNextIssueSearchPage(makePage(0, 100), 2)).toBeUndefined();
    expect(getNextIssueSearchPage(makePage(30, 30), 1)).toBeUndefined();
    expect(getNextIssueSearchPage(makePage(30, SEARCH_MAX_RESULTS + 500), 33)).toBe(34);
    expect(getNextIssueSearchPage(makePage(10, SEARCH_MAX_RESULTS + 500), 34)).toBeUndefined();
    expect(getNextIssueSearchPage(makePage(30, SEARCH_MAX_RESULTS + 500), 34)).toBeUndefined();
  });
});

describe("parseRetryAfter", () => {
  it("parses seconds and HTTP dates, ignoring missing or invalid values", () => {
    const now = Date.parse("2026-06-01T00:00:00Z");
    expect(parseRetryAfter(new Headers({ "retry-after": "30" }), now)).toBe(now + 30_000);
    expect(parseRetryAfter(new Headers({ "retry-after": "Mon, 01 Jun 2026 00:02:00 GMT" }), now)).toBe(now + 120_000);
    expect(parseRetryAfter(new Headers({ "retry-after": "not-a-date" }), now)).toBeNull();
    expect(parseRetryAfter(new Headers(), now)).toBeNull();
  });
});

describe("fetchContributions", () => {
  it("rejects invalid usernames without making a request", async () => {
    const fetchImpl = vi.fn();

    await expect(fetchContributions("not valid", { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({ kind: "invalid" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("maps a 422 search response to not_found", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ message: "Validation Failed" }, { status: 422 }));

    await expect(fetchContributions("octocat", { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: "not_found",
      status: 422,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("looks up metadata for only the top repositories by merged PR count", async () => {
    const prs = [
      ...Array.from({ length: 3 }, (_, i) => ({
        id: i + 1,
        number: i + 1,
        title: "Top repo PR",
        html_url: `https://github.com/octo/top/pull/${i + 1}`,
        repository_url: "https://api.github.com/repos/octo/top",
        labels: [],
        created_at: "2026-01-02T03:04:05Z",
      })),
      ...Array.from({ length: CONTRIBUTION_META_REPOS }, (_, i) => ({
        id: i + 4,
        number: 10 + i,
        title: "Repo PR",
        html_url: `https://github.com/octo/repo-${String(i).padStart(2, "0")}/pull/${10 + i}`,
        repository_url: `https://api.github.com/repos/octo/repo-${String(i).padStart(2, "0")}`,
        labels: [],
        created_at: "2026-01-02T03:04:05Z",
      })),
    ];
    let metadataQuery = "";
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const parsed = new URL(String(url));
      if (parsed.pathname === "/search/repositories") {
        metadataQuery = parsed.searchParams.get("q") ?? "";
        return jsonResponse({ items: [] });
      }
      if (parsed.searchParams.get("q")?.includes("is:merged")) return jsonResponse({ total_count: prs.length, items: prs });
      return jsonResponse({ total_count: 0, items: [] });
    });

    await fetchContributions("octocat", { fetchImpl: fetchImpl as typeof fetch });

    const reposInQuery = metadataQuery.match(/repo:octo\/[\w-]+/g) ?? [];
    expect(reposInQuery).toHaveLength(CONTRIBUTION_META_REPOS);
    expect(reposInQuery[0]).toBe("repo:octo/top");
    expect(reposInQuery).not.toContain("repo:octo/repo-19");
    expect(reposInQuery).toContain("repo:octo/repo-18");
  });

  it("resolves with empty repository metadata when the metadata search fails", async () => {
    const pr = {
      id: 1,
      number: 7,
      title: "Fix",
      html_url: "https://github.com/octo/project/pull/7",
      repository_url: "https://api.github.com/repos/octo/project",
      labels: [],
      created_at: "2026-01-02T03:04:05Z",
      pull_request: { merged_at: "2026-01-03T03:04:05Z" },
      author_association: "CONTRIBUTOR",
    };
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const parsed = new URL(String(url));
      if (parsed.pathname === "/search/repositories") return jsonResponse({ message: "Search failed" }, { status: 500 });
      if (parsed.searchParams.get("q")?.includes("is:merged")) return jsonResponse({ total_count: 1, items: [pr] });
      return jsonResponse({ total_count: 2, items: [] });
    });

    const result = await fetchContributions("octocat", { fetchImpl: fetchImpl as typeof fetch });

    expect(result.repos).toEqual({});
    expect(result.openCount).toBe(2);
    expect(result.prs[0]).toMatchObject({ repo: "octo/project", merged_at: "2026-01-03T03:04:05Z" });
  });

  it("falls back to created_at when merged_at is missing", async () => {
    const pr = {
      id: 1,
      number: 7,
      title: "Fix",
      html_url: "https://github.com/octo/project/pull/7",
      repository_url: "https://api.github.com/repos/octo/project",
      labels: [],
      created_at: "2026-01-02T03:04:05Z",
      pull_request: {},
    };
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const parsed = new URL(String(url));
      if (parsed.pathname === "/search/repositories") return jsonResponse({ items: [] });
      if (parsed.searchParams.get("q")?.includes("is:merged")) return jsonResponse({ total_count: 1, items: [pr] });
      return jsonResponse({ total_count: 0, items: [] });
    });

    const result = await fetchContributions("octocat", { fetchImpl: fetchImpl as typeof fetch });

    expect(result.prs[0].merged_at).toBe(pr.created_at);
    expect(result.prs[0].association).toBe("NONE");
  });
});

describe("fetchRateLimit", () => {
  it("converts the reset time from seconds to milliseconds", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ resources: { core: { limit: 5000, remaining: 4999, reset: 2_000_000_000 } } }));

    await expect(fetchRateLimit({ fetchImpl: fetchImpl as typeof fetch })).resolves.toEqual({
      limit: 5000,
      remaining: 4999,
      resetAt: 2_000_000_000_000,
    });
  });
});

describe("describeError", () => {
  it("formats rate-limit reset time with singular or plural minutes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    try {
      expect(describeError(new GitHubApiError("rate_limited", "limited", 403, { limit: 60, remaining: 0, resetAt: Date.now() + 30_000 }))).toContain("1 minute.");
      expect(describeError(new GitHubApiError("rate_limited", "limited", 403, { limit: 60, remaining: 0, resetAt: Date.now() + 120_000 }))).toContain("2 minutes.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns other GitHub API, Error and unknown messages", () => {
    expect(describeError(new GitHubApiError("not_found", "No such user", 404))).toBe("No such user");
    expect(describeError(new Error("Plain failure"))).toBe("Plain failure");
    expect(describeError({ message: "ignored" })).toBe("Something went wrong.");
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

  it.each([
    [MAX_REPOS, false],
    [MAX_REPOS + 1, true],
  ])("loads at most MAX_REPOS of %i repositories (truncated: %s)", async (publicRepos, truncated) => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.endsWith("/users/big")) return jsonResponse({ login: "big", public_repos: publicRepos, followers: 0 });
      const page = Number(new URL(u).searchParams.get("page"));
      return jsonResponse(Array.from({ length: 100 }, (_, i) => ({ id: page * 1000 + i })));
    });
    const profile = await fetchProfile("big", { fetchImpl: fetchImpl as typeof fetch });
    expect(profile.repos).toHaveLength(MAX_REPOS);
    expect(profile.reposTruncated).toBe(truncated);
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

describe("fetchEvents", () => {
  it("fetches public events in a single request and handles non-array payloads", async () => {
    const events = [{ id: "1", type: "WatchEvent", repo: { name: "octo/repo" }, created_at: "2026-12-27T00:00:00Z" }];
    const fetchImpl = vi.fn(async (_url: string | URL | Request) => jsonResponse(events));

    const result = await fetchEvents("@octocat", { fetchImpl: fetchImpl as typeof fetch });
    expect(result).toEqual(events);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String(fetchImpl.mock.calls[0][0])).toContain("/users/octocat/events/public?per_page=30");

    const nonArrayFetch = vi.fn(async () => jsonResponse({ unexpected: true }));
    await expect(fetchEvents("octocat", { fetchImpl: nonArrayFetch as typeof fetch })).resolves.toEqual([]);
  });

  it("rejects invalid usernames without making a request", async () => {
    const fetchImpl = vi.fn();
    await expect(fetchEvents("not valid", { fetchImpl: fetchImpl as typeof fetch })).rejects.toMatchObject({
      kind: "invalid",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("fetchRepoInsights", () => {
  const filler = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `area: ${i}` }));
  const issue = (number: number, label: string) => ({
    number,
    title: `Issue ${number}`,
    html_url: `https://github.com/acme/app/issues/${number}`,
    created_at: "2026-01-01T00:00:00Z",
    comments: 0,
    labels: [{ name: label }],
  });

  /** Serves a repo with the given labels page, and issues by lower-case label name. */
  function api(labels: { name: string }[], issuesByLabel: Record<string, () => Response>) {
    const requested: string[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.pathname === "/repos/acme/app") {
        return jsonResponse({
          id: 1,
          name: "app",
          full_name: "acme/app",
          html_url: "https://github.com/acme/app",
          owner: { login: "acme", avatar_url: "avatar", type: "Organization" },
          default_branch: "main",
          created_at: "2025-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        });
      }
      if (url.pathname.endsWith("/labels")) return jsonResponse(labels);
      const label = url.searchParams.get("labels");
      if (label !== null) {
        requested.push(label);
        return issuesByLabel[label.toLowerCase()]?.() ?? jsonResponse([]);
      }
      return jsonResponse(/languages|community/.test(url.pathname) ? {} : []);
    });
    return { requested, fetchImpl: fetchImpl as typeof fetch };
  }

  it("asks only for the repo's own labels when they fit on one page", async () => {
    const { requested, fetchImpl } = api([...filler(98), { name: "beginner" }], {
      beginner: () => jsonResponse([issue(1, "beginner")]),
    });
    const { openIssues } = await fetchRepoInsights("acme", "app", { fetchImpl });
    expect(requested).toEqual(["beginner"]);
    expect(openIssues?.map((i) => i.number)).toEqual([1]);
  });

  it("asks for the common labels by name when the first page is full", async () => {
    const { requested, fetchImpl } = api(filler(100), {
      "good first issue": () => jsonResponse([issue(2, "good first issue")]),
      "help wanted": () => jsonResponse([issue(3, "help wanted")]),
    });
    const { openIssues } = await fetchRepoInsights("acme", "app", { fetchImpl });
    expect(requested).toEqual(["good first issue", "help wanted"]);
    expect(openIssues?.map((i) => i.number)).toEqual([2, 3]);
  });

  it("does not ask twice for a common label already on a full first page", async () => {
    const { requested, fetchImpl } = api([...filler(99), { name: "Good First Issue" }], {});
    await fetchRepoInsights("acme", "app", { fetchImpl });
    expect(requested).toEqual(["Good First Issue", "help wanted"]);
  });

  it("keeps the other issues when a common label is missing or fails", async () => {
    const { fetchImpl } = api([...filler(99), { name: "beginner" }], {
      beginner: () => jsonResponse([issue(4, "beginner")]),
      "help wanted": () => jsonResponse({ message: "Validation Failed" }, { status: 422 }),
    });
    const { openIssues } = await fetchRepoInsights("acme", "app", { fetchImpl });
    expect(openIssues?.map((i) => i.number)).toEqual([4]);
  });
});

describe("fetchCollaboration", () => {
  const raw = (overrides: Record<string, unknown> = {}) => ({
    repository_url: "https://api.github.com/repos/acme/proj",
    state: "open",
    state_reason: null,
    created_at: "2026-01-01T00:00:00Z",
    closed_at: null,
    ...overrides,
  });
  const closed = { state: "closed", closed_at: "2026-01-02T00:00:00Z" };
  const fake = (respond: (q: string) => Response) => {
    const queries: string[] = [];
    const fetchImpl = (async (url: string | URL | Request) => {
      const q = new URL(String(url)).searchParams.get("q")!;
      queries.push(q);
      return respond(q);
    }) as typeof fetch;
    return { queries, fetchImpl };
  };
  const none = () => jsonResponse({ total_count: 0, items: [] });

  it("counts outcomes from one page per kind when it holds everything", async () => {
    const pulls = [
      raw({ pull_request: { merged_at: null } }),
      raw({ ...closed, pull_request: { merged_at: closed.closed_at } }),
      raw({ ...closed, pull_request: { merged_at: null } }),
    ];
    const issues = [
      raw({ state_reason: "reopened" }),
      raw({ ...closed, state_reason: "completed" }),
      raw(closed),
      raw({ ...closed, state_reason: "not_planned" }),
      raw({ ...closed, state_reason: "duplicate" }),
    ];
    const { queries, fetchImpl } = fake((q) =>
      q.includes("reviewed-by:")
        ? jsonResponse({ total_count: 9, items: [] })
        : jsonResponse(q.includes("is:pr") ? { total_count: 3, items: pulls } : { total_count: 5, items: issues }),
    );

    const result = await fetchCollaboration("@octocat", { fetchImpl });

    expect(queries).toHaveLength(3);
    expect(queries.every((q) => q.startsWith("is:public "))).toBe(true);
    expect(result.pulls).toMatchObject({ total: 3, open: 1, done: 1 });
    expect(result.pulls.items.map((i) => i.outcome)).toEqual(["open", "done", "dropped"]);
    expect(result.issues).toMatchObject({ total: 5, open: 1, done: 2 });
    expect(result.issues.items.map((i) => i.outcome)).toEqual(["open", "done", "done", "dropped", "dropped"]);
    expect(result).toMatchObject({ reviewed: 9, incomplete: false });
  });

  it("asks for exact counts when there is more than one page", async () => {
    const { queries, fetchImpl } = fake((q) => {
      if (!q.includes("is:pr author:")) return none();
      if (q.includes("is:merged")) return jsonResponse({ total_count: 300, items: [raw()] });
      if (q.includes("is:open")) return jsonResponse({ total_count: 40, items: [raw()] });
      return jsonResponse({ total_count: 400, items: Array.from({ length: 100 }, () => raw({ pull_request: {} })) });
    });

    const { pulls } = await fetchCollaboration("octocat", { fetchImpl });

    expect(queries).toHaveLength(5);
    expect(pulls).toMatchObject({ total: 400, open: 40, done: 300 });
    expect(pulls.items).toHaveLength(100);
  });

  it("flags timed-out searches", async () => {
    const { fetchImpl } = fake((q) => jsonResponse({ total_count: 0, items: [], incomplete_results: q.includes("is:issue") }));
    await expect(fetchCollaboration("octocat", { fetchImpl })).resolves.toMatchObject({ incomplete: true });
  });

  it("keeps the report when only the review search fails", async () => {
    const { fetchImpl } = fake((q) => (q.includes("reviewed-by:") ? jsonResponse({}, { status: 500 }) : none()));
    await expect(fetchCollaboration("octocat", { fetchImpl })).resolves.toMatchObject({ reviewed: null });
  });

  it("reports unknown and invalid users", async () => {
    const { queries, fetchImpl } = fake(() => jsonResponse({ message: "Validation Failed" }, { status: 422 }));
    await expect(fetchCollaboration("not valid", { fetchImpl })).rejects.toMatchObject({ kind: "invalid" });
    expect(queries).toHaveLength(0);
    await expect(fetchCollaboration("octocat", { fetchImpl })).rejects.toMatchObject({ kind: "not_found" });
  });
});

describe("fetchCommitActivity", () => {
  it("loads default branch statistics through the shared client", async () => {
    const weeks = [{ week: 1703980800, days: [0, 2, 3, 0, 0, 0, 1] }];
    const fetchImpl = vi.fn(async () => jsonResponse(weeks));
    expect(await fetchCommitActivity("acme/proj", { fetchImpl })).toEqual(weeks);
    expect(fetchImpl).toHaveBeenCalledWith("https://api.github.com/repos/acme/proj/stats/commit_activity", expect.anything());
  });

  it("distinguishes preparing statistics from an empty response", async () => {
    const request = (status: number) => fetchCommitActivity("acme/proj", {
      fetchImpl: async () => new Response(null, { status }),
    });
    await expect(request(202)).rejects.toMatchObject({ status: 202 });
    await expect(request(204)).resolves.toEqual([]);
  });
});

describe("conditional requests", () => {
  const RATE_LIMIT = { "x-ratelimit-limit": "5000", "x-ratelimit-remaining": "4999", "x-ratelimit-reset": "2000000000" };

  /** Answers like GitHub: 200 with an ETag, 304 without a body when it is sent that ETag, 404 for anything else. */
  function fakeGitHub(bodies: Record<string, unknown>) {
    const calls: { path: string; ifNoneMatch: string | null; status: number }[] = [];
    const fetchImpl = async (url: string | URL | Request, init?: RequestInit) => {
      const path = String(url).replace("https://api.github.com", "");
      const ifNoneMatch = new Headers(init?.headers).get("if-none-match");
      const etag = `W/"${path}"`;
      const status = !(path in bodies) ? 404 : ifNoneMatch === etag ? 304 : 200;
      calls.push({ path, ifNoneMatch, status });
      if (status === 304) return new Response(null, { status, headers: RATE_LIMIT });
      return jsonResponse(bodies[path] ?? null, { status, headers: status === 200 ? { etag, ...RATE_LIMIT } : {} });
    };
    return { calls, fetchImpl: fetchImpl as typeof fetch };
  }

  beforeEach(() => clearValidatorCache());

  it("sends the ETag again and returns the same user on 304", async () => {
    const { calls, fetchImpl } = fakeGitHub({ "/users/octocat": { login: "octocat", id: 1, public_repos: 8 } });
    const onRateLimit = vi.fn();
    const opts = { token: "abc", fetchImpl, onRateLimit };

    const first = await fetchUser("octocat", opts);
    onRateLimit.mockClear();
    const second = await fetchUser("octocat", opts);

    expect(calls).toEqual([
      { path: "/users/octocat", ifNoneMatch: null, status: 200 },
      { path: "/users/octocat", ifNoneMatch: 'W/"/users/octocat"', status: 304 },
    ]);
    expect(first).toMatchObject({ login: "octocat", public_repos: 8 });
    expect(second).toEqual(first);
    expect(onRateLimit).toHaveBeenCalledExactlyOnceWith({ limit: 5000, remaining: 4999, resetAt: 2_000_000_000_000 });
  });

  it("returns every repository when all pages are 304", async () => {
    const page = (n: number) => `/users/octocat/repos?per_page=100&sort=updated&type=owner&page=${n}`;
    const { calls, fetchImpl } = fakeGitHub({
      [page(1)]: Array.from({ length: 100 }, (_, i) => ({ id: i, name: `repo-${i}` })),
      [page(2)]: Array.from({ length: 50 }, (_, i) => ({ id: 100 + i, name: `repo-${100 + i}` })),
    });

    const first = await fetchAllRepos("octocat", 150, { token: "abc", fetchImpl });
    const second = await fetchAllRepos("octocat", 150, { token: "abc", fetchImpl });

    expect(calls.map((c) => c.status)).toEqual([200, 200, 304, 304]);
    expect(second.repos).toHaveLength(150);
    expect(second).toEqual(first);
  });

  it("builds the same repository report from 304s", async () => {
    const issue = (number: number, more = {}) => ({ number, title: `Issue ${number}`, labels: [{ name: "good first issue" }], ...more });
    const { calls, fetchImpl } = fakeGitHub({
      "/repos/octo/app": { id: 1, full_name: "octo/app", owner: { login: "octo" } },
      "/repos/octo/app/languages": { TypeScript: 100 },
      "/repos/octo/app/commits?per_page=100": [{ sha: "a1", commit: { message: "Fix\n\nDetails", author: { date: "2026-12-01T00:00:00Z", name: "Mona" } } }],
      "/repos/octo/app/pulls?state=closed&sort=updated&direction=desc&per_page=50": [],
      "/repos/octo/app/issues?state=open&sort=created&direction=desc&per_page=100": [issue(9, { pull_request: {} }), issue(8)],
      "/repos/octo/app/labels?per_page=100": [{ name: "good first issue" }, { name: "bug" }],
      "/repos/octo/app/issues?state=open&per_page=50&labels=good%20first%20issue": [issue(8), issue(3)],
      "/repos/octo/app/releases?per_page=5": [{ tag_name: "v2", draft: true }, { tag_name: "v1", name: "One" }],
    });

    const first = await fetchRepoInsights("octo", "app", { token: "abc", fetchImpl });
    calls.length = 0;
    const second = await fetchRepoInsights("octo", "app", { token: "abc", fetchImpl });

    expect(first).toMatchObject({
      languages: { TypeScript: 100 },
      contributors: null,
      commits: [{ sha: "a1", author: "Mona", message: "Fix" }],
      closedPulls: [],
      openIssues: [{ number: 8 }, { number: 3 }],
      community: null,
      releases: [{ tag: "v1" }],
    });
    expect(second).toEqual({ ...first, fetchedAt: second.fetchedAt });
    expect(calls.filter((c) => c.status === 200)).toEqual([]);
    expect(calls.filter((c) => c.status === 304)).toHaveLength(8);
  });

  it("keeps only what the activity feed shows, and shows the same from a 304", async () => {
    const push = (payload: object) => ({ id: "1", type: "PushEvent", repo: { id: 7, name: "octo/app" }, created_at: "2026-12-27T00:00:00Z", actor: { id: 1 }, payload });
    const issue = { number: 3, title: "A bug", html_url: "https://github.com/octo/app/issues/3", body: "x".repeat(5000), user: { login: "mona" } };
    const { calls, fetchImpl } = fakeGitHub({
      "/users/octocat/events/public?per_page=30": [push({ commits: [{ sha: "a" }, { sha: "b" }] }), { ...push({ action: "opened", issue }), type: "IssuesEvent" }],
    });

    const first = await fetchEvents("octocat", { token: "abc", fetchImpl });
    const second = await fetchEvents("octocat", { token: "abc", fetchImpl });

    expect(calls.map((c) => c.status)).toEqual([200, 304]);
    expect(first[1]).toEqual({
      id: "1",
      type: "IssuesEvent",
      repo: { name: "octo/app" },
      created_at: "2026-12-27T00:00:00Z",
      payload: { action: "opened", issue: { number: 3, title: "A bug", html_url: issue.html_url } },
    });
    expect(second).toEqual(first);
    expect(second.map((event) => summarizeEvent(event)?.summary)).toEqual(["Pushed 2 commits to octo/app", "Opened issue #3 in octo/app"]);
  });

  it("does not take a list of only pull requests for an empty one", async () => {
    const { fetchImpl } = fakeGitHub({
      "/repos/octo/app": { id: 1, full_name: "octo/app", owner: { login: "octo" } },
      "/repos/octo/app/labels?per_page=100": [{ name: "good first issue" }],
      "/repos/octo/app/issues?state=open&per_page=50&labels=good%20first%20issue": [{ number: 9, pull_request: {} }],
    });
    const { openIssues } = await fetchRepoInsights("octo", "app", { token: "abc", fetchImpl });
    expect(openIssues).toEqual([]);
  });

  it("asks once more without the ETag when the stored body is damaged", async () => {
    vi.useFakeTimers();
    try {
      const { calls, fetchImpl } = fakeGitHub({ "/users/octocat": { login: "octocat", id: 1 } });
      const first = await fetchUser("octocat", { token: "abc", fetchImpl });
      vi.advanceTimersByTime(1000);
      const stored = JSON.parse(sessionStorage.getItem("gpa-etag-cache")!);
      stored.entries[0][1].body = '{"login":';
      clearValidatorCache();
      sessionStorage.setItem("gpa-etag-cache", JSON.stringify(stored));

      await expect(fetchUser("octocat", { token: "abc", fetchImpl })).resolves.toEqual(first);
      expect(calls.map((c) => c.status)).toEqual([200, 304, 200]);
      expect(calls[2].ifNoneMatch).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends no ETag without a token", async () => {
    const { calls, fetchImpl } = fakeGitHub({ "/users/octocat": { login: "octocat", id: 1 } });
    await fetchUser("octocat", { fetchImpl });
    await fetchUser("octocat", { token: "", fetchImpl });
    expect(calls.map((c) => c.ifNoneMatch)).toEqual([null, null]);
  });

  it("shares one 304 between identical requests at the same time", async () => {
    const { calls, fetchImpl } = fakeGitHub({ "/users/octocat": { login: "octocat", id: 1 } });
    const opts = { token: "abc", fetchImpl };
    const first = await fetchUser("octocat", opts);

    const [second, third] = await Promise.all([fetchUser("octocat", opts), fetchUser("octocat", opts)]);

    expect(calls.map((c) => c.status)).toEqual([200, 304]);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(third).not.toBe(second);
  });

  it("does not hand a 304 to a request that has no copy to show for it", async () => {
    const { calls, fetchImpl } = fakeGitHub({ "/users/octocat": { login: "octocat", id: 1 } });
    const opts = { token: "abc", fetchImpl };
    const first = await fetchUser("octocat", opts);

    const conditional = fetchUser("octocat", opts);
    clearValidatorCache();
    const plain = fetchUser("octocat", opts);

    expect(await conditional).toEqual(first);
    expect(await plain).toEqual(first);
    expect(calls.map((c) => c.status)).toEqual([200, 304, 200]);
  });
});

describe("request scheduling through the client", () => {
  const rate = (remaining: number) => ({
    "x-ratelimit-limit": "60",
    "x-ratelimit-remaining": String(remaining),
    "x-ratelimit-reset": "100",
  });

  it("shares one network call between identical requests without sharing the result", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse([{ week: 1, days: [1] }]));
    const [first, second] = await Promise.all([
      fetchCommitActivity("acme/proj", { fetchImpl }),
      fetchCommitActivity("acme/proj", { fetchImpl }),
    ]);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
  });

  it("reports the rate limit of both the limited and the retried response", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ message: "secondary rate limit" }, { status: 403, headers: { ...rate(41), "retry-after": "0" } }))
      .mockResolvedValueOnce(jsonResponse([], { headers: rate(40) }));
    const onRateLimit = vi.fn();

    await expect(fetchCommitActivity("acme/proj", { fetchImpl, onRateLimit })).resolves.toEqual([]);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(onRateLimit.mock.calls.map(([info]) => info.remaining)).toEqual([41, 40]);
  });
});

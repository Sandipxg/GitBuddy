import {
  CONTRIBUTION_META_REPOS,
  describeError,
  fetchCollaboration,
  fetchCommitActivity,
  fetchContributions,
  fetchEvents,
  fetchProfile,
  fetchRateLimit,
  fetchRepoInsights,
  GitHubApiError,
  MAX_REPOS,
  normalizeUsername,
  parseRateLimit,
  searchIssues,
  searchRepositories,
} from "./github";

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

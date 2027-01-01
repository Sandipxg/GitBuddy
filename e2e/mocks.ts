import type { Page } from "@playwright/test";
import type { RankedEntry } from "../src/lib/leaderboard";

const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const MOCK_CARD_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240" viewBox="0 0 480 240"><rect width="480" height="240" fill="#18181b"/></svg>';

const RATE_HEADERS = {
  "x-ratelimit-limit": "5000",
  "x-ratelimit-remaining": "4999",
  "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
};

const LEADERBOARD_MOCK_ENTRIES: RankedEntry[] = [
  {
    login: "ada",
    displayLogin: "ada",
    name: "Ada Lovelace",
    avatarUrl: "https://avatars.githubusercontent.com/u/10",
    score: 86.4,
    league: "supernova",
    level: 22,
    title: "Legend",
    rank: 1,
    joinOrder: 1,
    checks: 5,
    firstCheckedAt: "2026-12-01T00:00:00Z",
    lastCheckedAt: "2026-12-28T00:00:00Z",
    contributions: 5200,
    currentStreak: 15,
    longestStreak: 45,
    prs: 140,
    commits: 4100,
    reviews: 65,
    repos: 32,
    activeWeeks: 50,
    badges: [
      { id: "rank", tier: 4, label: "Number 1", description: "Number 1 on the GitBuddy board", icon: "trophy" },
      { id: "commits", tier: 3, label: "2,000 commits", description: "2,000+ commits in the last 12 months", icon: "git-commit-horizontal" },
      { id: "pull-requests", tier: 2, label: "25 PRs", description: "25+ PRs in the last 12 months", icon: "git-pull-request" },
      { id: "on-fire", tier: 1, label: "On fire: 3 days", description: "Contributing 3+ days in a row, right now", icon: "zap" },
    ],
  },
  {
    login: "gaearon",
    displayLogin: "gaearon",
    name: "Dan Abramov",
    avatarUrl: "https://avatars.githubusercontent.com/u/11",
    score: 69.7,
    league: "nova",
    level: 12,
    title: "Veteran",
    rank: 2,
    joinOrder: 7,
    checks: 3,
    firstCheckedAt: "2026-12-05T00:00:00Z",
    lastCheckedAt: "2026-12-28T00:00:00Z",
    contributions: 1300,
    currentStreak: 4,
    longestStreak: 14,
    prs: 40,
    commits: 900,
    reviews: 18,
    repos: 12,
    activeWeeks: 38,
    badges: [
      { id: "rank", tier: 3, label: "Podium", description: "In the top 3 of the GitBuddy board", icon: "trophy" },
      { id: "on-fire", tier: 1, label: "On fire: 3 days", description: "Contributing 3+ days in a row, right now", icon: "zap" },
    ],
  },
  {
    login: "octocat",
    displayLogin: "octocat",
    name: "The Octocat",
    avatarUrl: "https://avatars.githubusercontent.com/u/1",
    score: 52.5,
    league: "comet",
    level: 8,
    title: "Builder",
    rank: 3,
    joinOrder: 42,
    checks: 2,
    firstCheckedAt: "2026-12-10T00:00:00Z",
    lastCheckedAt: "2026-12-28T00:00:00Z",
    contributions: 560,
    currentStreak: 3,
    longestStreak: 9,
    prs: 17,
    commits: 480,
    reviews: 2,
    repos: 9,
    activeWeeks: 30,
    badges: [
      { id: "pull-requests", tier: 1, label: "First PR", description: "1+ PRs in the last 12 months", icon: "git-pull-request" },
    ],
  },
  {
    login: "linus",
    displayLogin: "linus",
    name: null,
    avatarUrl: "https://avatars.githubusercontent.com/u/12",
    score: 34.2,
    league: "blaze",
    level: 4,
    title: "Contributor",
    rank: 4,
    joinOrder: 110,
    checks: 1,
    firstCheckedAt: "2026-12-20T00:00:00Z",
    lastCheckedAt: "2026-12-28T00:00:00Z",
    contributions: 120,
    currentStreak: 0,
    longestStreak: 4,
    prs: 4,
    commits: 95,
    reviews: 0,
    repos: 3,
    activeWeeks: 12,
    badges: [],
  },
];

export async function blockExternalNetwork(page: Page) {
  await page.route(/^https?:\/\/(?!(?:127\.0\.0\.1|localhost)(?::|\/|$))/, (route) => route.abort());
}

export async function mockLeaderboardApi(page: Page) {
  await page.route("https://avatars.githubusercontent.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );

  await page.route("**/api/leaderboard**", (route) => {
    const url = new URL(route.request().url());
    const league = url.searchParams.get("league");
    const user = url.searchParams.get("user")?.toLowerCase() ?? null;
    const top = league ? LEADERBOARD_MOCK_ENTRIES.filter((e) => e.league === league) : LEADERBOARD_MOCK_ENTRIES;
    const me = user ? (LEADERBOARD_MOCK_ENTRIES.find((e) => e.login === user) ?? null) : undefined;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        top,
        total: LEADERBOARD_MOCK_ENTRIES.length,
        ...(me !== undefined ? { me } : {}),
      }),
    });
  });

  await page.route("**/api/card**", (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("format") === "prefs") {
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    return route.fulfill({ status: 200, contentType: "image/svg+xml", body: MOCK_CARD_SVG });
  });
}

export async function mockAuth(page: Page, mode: "signed-in" | "signed-out") {
  await page.route("**/api/auth/get-session", (route) => {
    if (mode === "signed-out") {
      return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        session: { id: "s1", userId: "u1", expiresAt: "2099-01-01T00:00:00.000Z" },
        user: {
          id: "u1",
          name: "The Octocat",
          email: "octocat@example.com",
          login: "octocat",
          image: "https://avatars.githubusercontent.com/u/1",
        },
      }),
    });
  });

  await page.route("**/api/auth/get-access-token", (route) => {
    if (mode === "signed-out") {
      return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ message: "Unauthorized" }) });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ accessToken: "gho_e2e_mock" }),
    });
  });
}

export async function mockGitHubApi(page: Page) {
  await page.route("https://avatars.githubusercontent.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );
  await page.route("https://ghchart.rshah.org/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: TRANSPARENT_PNG }),
  );

  await page.route("https://api.github.com/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", headers: RATE_HEADERS, body: JSON.stringify(body) });

    if (path === "/users/octocat") {
      return json({
        login: "octocat",
        id: 1,
        name: "The Octocat",
        avatar_url: "https://avatars.githubusercontent.com/u/1",
        html_url: "https://github.com/octocat",
        bio: "Friendly mascot",
        company: "@github",
        blog: "https://github.blog",
        location: "San Francisco",
        email: null,
        public_repos: 2,
        public_gists: 2,
        followers: 120,
        following: 5,
        created_at: "2020-01-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      });
    }

    if (path === "/users/octocat/repos") {
      return json([
        {
          id: 101,
          name: "hello-world",
          full_name: "octocat/hello-world",
          html_url: "https://github.com/octocat/hello-world",
          description: "My first repository",
          fork: false,
          archived: false,
          language: "TypeScript",
          topics: ["typescript", "starter"],
          homepage: null,
          license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
          stargazers_count: 42,
          forks_count: 8,
          watchers_count: 42,
          open_issues_count: 3,
          size: 240,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
          pushed_at: "2026-12-20T00:00:00Z",
        },
        {
          id: 102,
          name: "spoon-knife",
          full_name: "octocat/spoon-knife",
          html_url: "https://github.com/octocat/spoon-knife",
          description: "Test repository",
          fork: false,
          archived: false,
          language: "Python",
          topics: [],
          homepage: null,
          license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
          stargazers_count: 15,
          forks_count: 3,
          watchers_count: 15,
          open_issues_count: 1,
          size: 120,
          created_at: "2025-01-01T00:00:00Z",
          updated_at: "2026-12-10T00:00:00Z",
          pushed_at: "2026-12-10T00:00:00Z",
        },
      ]);
    }

    if (path === "/users/octocat/events/public") {
      return json([
        {
          id: "e1",
          type: "WatchEvent",
          repo: { name: "octocat/hello-world" },
          created_at: "2026-12-26T10:00:00Z",
        },
      ]);
    }

    if (path === "/users/hubot") {
      return json({
        login: "hubot",
        id: 2,
        name: "Hubot",
        avatar_url: "https://avatars.githubusercontent.com/u/2",
        html_url: "https://github.com/hubot",
        bio: "Helpful automation bot",
        company: "@github",
        blog: "https://hubot.github.com",
        location: "San Francisco",
        email: null,
        public_repos: 2,
        public_gists: 0,
        followers: 85,
        following: 2,
        created_at: "2019-06-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      });
    }

    if (path === "/users/hubot/repos") {
      return json([
        {
          id: 103,
          name: "hubot-scripts",
          full_name: "hubot/hubot-scripts",
          html_url: "https://github.com/hubot/hubot-scripts",
          description: "Automation scripts",
          fork: false,
          archived: false,
          language: "TypeScript",
          topics: ["bot", "typescript"],
          homepage: null,
          license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
          stargazers_count: 60,
          forks_count: 14,
          watchers_count: 60,
          open_issues_count: 2,
          size: 310,
          created_at: "2023-05-01T00:00:00Z",
          updated_at: "2026-12-18T00:00:00Z",
          pushed_at: "2026-12-18T00:00:00Z",
        },
        {
          id: 104,
          name: "chat-adapter",
          full_name: "hubot/chat-adapter",
          html_url: "https://github.com/hubot/chat-adapter",
          description: "Chat integration helper",
          fork: false,
          archived: false,
          language: "JavaScript",
          topics: ["chat"],
          homepage: null,
          license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
          stargazers_count: 18,
          forks_count: 4,
          watchers_count: 18,
          open_issues_count: 1,
          size: 140,
          created_at: "2024-09-01T00:00:00Z",
          updated_at: "2026-12-05T00:00:00Z",
          pushed_at: "2026-12-05T00:00:00Z",
        },
      ]);
    }

    if (path === "/users/hubot/events/public") {
      return json([
        {
          id: "e2",
          type: "WatchEvent",
          repo: { name: "hubot/hubot-scripts" },
          created_at: "2026-12-25T10:00:00Z",
        },
      ]);
    }

    if (path === "/repos/acme/proj") {
      return json({
        id: 201,
        name: "proj",
        full_name: "acme/proj",
        html_url: "https://github.com/acme/proj",
        description: "Welcoming open-source project",
        homepage: null,
        owner: { login: "acme", avatar_url: "https://avatars.githubusercontent.com/u/2", type: "Organization" },
        fork: false,
        archived: false,
        disabled: false,
        parent: null,
        language: "TypeScript",
        topics: ["react", "typescript"],
        license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
        default_branch: "main",
        stargazers_count: 1200,
        forks_count: 150,
        subscribers_count: 45,
        open_issues_count: 18,
        size: 2400,
        has_issues: true,
        has_discussions: false,
        has_wiki: false,
        created_at: "2022-01-01T00:00:00Z",
        updated_at: "2026-12-25T00:00:00Z",
        pushed_at: "2026-12-26T00:00:00Z",
      });
    }

    if (path === "/repos/acme/proj/languages") {
      return json({ TypeScript: 85000, CSS: 15000 });
    }

    if (path === "/repos/acme/proj/contributors") {
      return json(
        Array.from({ length: 5 }, (_, i) => ({
          login: `dev${i + 1}`,
          avatar_url: "https://avatars.githubusercontent.com/u/2",
          html_url: `https://github.com/dev${i + 1}`,
          contributions: 50 - i * 5,
          type: "User",
        })),
      );
    }

    if (path === "/repos/acme/proj/commits") {
      const now = Date.now();
      return json(
        Array.from({ length: 5 }, (_, i) => ({
          sha: `sha${i}`,
          commit: {
            author: { name: `dev${i + 1}`, date: new Date(now - i * 86_400_000).toISOString() },
            message: `feat: update ${i}`,
          },
          author: { login: `dev${i + 1}` },
        })),
      );
    }

    if (path === "/repos/acme/proj/pulls") {
      const now = Date.now();
      return json(
        Array.from({ length: 5 }, (_, i) => ({
          number: i + 1,
          created_at: new Date(now - (10 + i) * 86_400_000).toISOString(),
          closed_at: new Date(now - (8 + i) * 86_400_000).toISOString(),
          merged_at: new Date(now - (8 + i) * 86_400_000).toISOString(),
          user: { login: `contrib${i + 1}` },
          author_association: "CONTRIBUTOR",
        })),
      );
    }

    if (path === "/repos/acme/proj/issues") {
      return json([
        {
          number: 11,
          title: "Improve button focus ring",
          html_url: "https://github.com/acme/proj/issues/11",
          created_at: "2026-12-20T00:00:00Z",
          comments: 1,
          labels: [{ name: "good first issue" }],
          assignee: null,
          assignees: [],
        },
        {
          number: 12,
          title: "Add keyboard shortcut help",
          html_url: "https://github.com/acme/proj/issues/12",
          created_at: "2026-12-21T00:00:00Z",
          comments: 0,
          labels: [{ name: "good first issue" }],
          assignee: null,
          assignees: [],
        },
      ]);
    }

    if (path === "/repos/acme/proj/community/profile") {
      return json({
        health_percentage: 100,
        files: {
          readme: { html_url: "https://github.com/acme/proj#readme" },
          contributing: { html_url: "https://github.com/acme/proj/blob/main/CONTRIBUTING.md" },
          code_of_conduct: { html_url: "https://github.com/acme/proj/blob/main/CODE_OF_CONDUCT.md" },
          license: { html_url: "https://github.com/acme/proj/blob/main/LICENSE" },
          issue_template: { html_url: "https://github.com/acme/proj/.github/ISSUE_TEMPLATE" },
          pull_request_template: { html_url: "https://github.com/acme/proj/.github/pull_request_template.md" },
        },
      });
    }

    if (path === "/repos/acme/proj/releases") {
      return json([
        {
          tag_name: "v1.4.0",
          name: "v1.4.0",
          html_url: "https://github.com/acme/proj/releases/tag/v1.4.0",
          published_at: "2026-12-20T00:00:00Z",
        },
      ]);
    }

    if (path === "/repos/acme/proj/labels") {
      return json([{ name: "good first issue" }, { name: "help wanted" }]);
    }

    if (path === "/search/repositories") {
      return json({
        total_count: 1,
        items: [
          {
            id: 99,
            full_name: "acme/starter-kit",
            html_url: "https://github.com/acme/starter-kit",
            description: "Friendly starter project",
            owner: { login: "acme", avatar_url: "https://avatars.githubusercontent.com/u/2" },
            language: "TypeScript",
            topics: ["gssoc", "typescript"],
            stargazers_count: 320,
            forks_count: 45,
            open_issues_count: 12,
            pushed_at: "2026-12-25T00:00:00Z",
          },
        ],
      });
    }

    if (path === "/search/issues") {
      const q = url.searchParams.get("q") ?? "";
      if (q.includes("repo:acme/proj")) {
        return json({
          total_count: 1,
          incomplete_results: false,
          items: [
            {
              id: 502,
              number: 11,
              title: "Improve button focus ring",
              html_url: "https://github.com/acme/proj/issues/11",
              repository_url: "https://api.github.com/repos/acme/proj",
              labels: [{ name: "good first issue" }],
              comments: 1,
              created_at: "2026-12-24T00:00:00Z",
            },
          ],
        });
      }
      return json({
        total_count: 1,
        items: [
          {
            id: 501,
            number: 14,
            title: "Add dark mode toggle to docs",
            html_url: "https://github.com/acme/starter-kit/issues/14",
            repository_url: "https://api.github.com/repos/acme/starter-kit",
            labels: [{ name: "gssoc" }, { name: "good first issue" }],
            comments: 0,
            created_at: "2026-12-24T00:00:00Z",
          },
        ],
      });
    }

    return json({ message: `Unmocked GitHub API route in E2E: ${path}` }, 500);
  });
}

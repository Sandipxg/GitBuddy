import type { Page } from "@playwright/test";

const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const RATE_HEADERS = {
  "x-ratelimit-limit": "5000",
  "x-ratelimit-remaining": "4999",
  "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
};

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

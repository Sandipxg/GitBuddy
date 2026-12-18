import { describe, expect, it } from "vitest";
import { fetchActivityStats } from "./githubStats";
import { LeaderboardError } from "./leaderboard";

const now = new Date("2026-12-18T12:00:00Z");

function day(date: string, contributionCount: number) {
  return { date, contributionCount };
}

const statsResponse = {
  data: {
    viewer: { login: "Octo" },
    user: {
      login: "Octo",
      name: "Octo Cat",
      avatarUrl: "https://avatars.example/octo",
      year: {
        contributionYears: [2026, 2025],
        totalRepositoriesWithContributedCommits: 7,
        contributionCalendar: {
          weeks: [{ contributionDays: [day("2026-12-15", 1), day("2026-12-16", 4), day("2026-12-17", 2), day("2026-12-18", 1)] }],
        },
        commitContributionsByRepository: [
          // 2026-12-15 is only a README commit, so it isn't an active day.
          { repository: { nameWithOwner: "octo/octo" }, contributions: { nodes: [{ occurredAt: "2026-12-15T09:00:00Z", commitCount: 1 }] } },
        ],
      },
    },
  },
};

const lifetimeResponse = {
  data: {
    user: {
      y2026: { totalCommitContributions: 300, totalPullRequestContributions: 20, totalPullRequestReviewContributions: 5 },
      y2025: { totalCommitContributions: 100, totalPullRequestContributions: 10, totalPullRequestReviewContributions: 1 },
    },
  },
};

function mockFetch(responses: unknown[], seen: { body: string; auth: string | null }[] = []): typeof fetch {
  return (async (_url: string, init?: RequestInit) => {
    seen.push({ body: String(init?.body), auth: new Headers(init?.headers).get("Authorization") });
    const next = responses.shift();
    if (next instanceof Response) return next;
    return new Response(JSON.stringify(next), { status: 200 });
  }) as typeof fetch;
}

async function rejects(p: Promise<unknown>): Promise<LeaderboardError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof LeaderboardError) return e;
    throw e;
  }
  throw new Error("expected a LeaderboardError");
}

describe("fetchActivityStats", () => {
  it("reads active days, streak, lifetime totals and repos", async () => {
    const seen: { body: string; auth: string | null }[] = [];
    const stats = await fetchActivityStats("octo", {
      token: "tok",
      requireOwnToken: true,
      now,
      fetchImpl: mockFetch([statsResponse, lifetimeResponse], seen),
    });
    expect(stats).toEqual({
      login: "Octo",
      name: "Octo Cat",
      avatarUrl: "https://avatars.example/octo",
      activeDays: 3,
      streak: 3,
      commits: 400,
      prs: 30,
      reviews: 6,
      repos: 7,
    });
    expect(seen).toHaveLength(2);
    expect(seen[0].auth).toBe("Bearer tok");
    expect(seen[1].body).toContain('y2025: contributionsCollection(from: \\"2025-01-01T00:00:00Z\\"');
  });

  it("refuses a token that belongs to someone else", async () => {
    const err = await rejects(
      fetchActivityStats("someone", { token: "tok", requireOwnToken: true, now, fetchImpl: mockFetch([statsResponse]) }),
    );
    expect(err).toMatchObject({ status: 403, code: "token_mismatch" });
  });

  it("reports unknown users and organizations as not found", async () => {
    const err = await rejects(
      fetchActivityStats("vercel", {
        token: "tok",
        requireOwnToken: false,
        now,
        fetchImpl: mockFetch([{ data: { viewer: { login: "Octo" }, user: null } }]),
      }),
    );
    expect(err).toMatchObject({ status: 404, code: "not_found" });
  });

  it("fails rather than saving partial lifetime totals", async () => {
    const err = await rejects(
      fetchActivityStats("octo", {
        token: "tok",
        requireOwnToken: true,
        now,
        fetchImpl: mockFetch([statsResponse, new Response("{}", { status: 502 })]),
      }),
    );
    expect(err).toMatchObject({ status: 503, code: "github_unavailable" });
  });

  it("asks the user to sign in again when GitHub rejects the token", async () => {
    const err = await rejects(
      fetchActivityStats("octo", { token: "old", requireOwnToken: true, now, fetchImpl: mockFetch([new Response("", { status: 401 })]) }),
    );
    expect(err).toMatchObject({ status: 401, code: "sign_in_required" });
  });
});

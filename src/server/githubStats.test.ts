import { describe, expect, it } from "vitest";
import { fetchActivityStats } from "./githubStats";
import { LeaderboardError } from "./leaderboard";

const now = new Date("2026-12-18T12:00:00Z");
const day = (date: string, contributionCount: number) => ({ date, contributionCount });

const response = {
  data: {
    viewer: { login: "Octo" },
    user: {
      login: "Octo",
      name: "Octo Cat",
      avatarUrl: "https://avatars.githubusercontent.com/u/1",
      year: {
        totalCommitContributions: 300,
        totalPullRequestContributions: 20,
        totalPullRequestReviewContributions: 5,
        totalRepositoriesWithContributedCommits: 7,
        contributionCalendar: {
          totalContributions: 330,
          weeks: [
            { contributionDays: [day("2026-11-10", 5)] },
            { contributionDays: [day("2026-12-01", 1), day("2026-12-02", 1), day("2026-12-03", 1), day("2026-12-04", 0)] },
            { contributionDays: [day("2026-12-08", 0), day("2026-12-09", 0)] },
            { contributionDays: [day("2026-12-16", 0), day("2026-12-17", 2), day("2026-12-18", 0)] },
          ],
        },
      },
      month: {
        totalCommitContributions: 40,
        totalPullRequestContributions: 4,
        totalPullRequestReviewContributions: 2,
        totalRepositoriesWithContributedCommits: 3,
        contributionCalendar: { totalContributions: 48 },
      },
      week: {
        totalCommitContributions: 12,
        totalPullRequestContributions: 2,
        totalPullRequestReviewContributions: 1,
        totalRepositoriesWithContributedCommits: 2,
        contributionCalendar: { totalContributions: 15 },
      },
    },
  },
};

function mockFetch(responses: unknown[], seen: { body: string; auth: string | null }[] = []): typeof fetch {
  return (async (_url: string, init?: RequestInit) => {
    seen.push({ body: String(init?.body), auth: new Headers(init?.headers).get("Authorization") });
    const next = responses.shift();
    return next instanceof Response ? next : new Response(JSON.stringify(next), { status: 200 });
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
  it("reads the last 12 months plus 30-day and 7-day slices in one request", async () => {
    const seen: { body: string; auth: string | null }[] = [];
    const stats = await fetchActivityStats("octo", { token: "tok", requireOwnToken: true, now, fetchImpl: mockFetch([response], seen) });
    expect(stats).toEqual({
      login: "Octo",
      name: "Octo Cat",
      avatarUrl: "https://avatars.githubusercontent.com/u/1",
      activeWeeks: 3,
      currentStreak: 1,
      longestStreak: 3,
      contributions: 330,
      commits: 300,
      prs: 20,
      reviews: 5,
      repos: 7,
      month: {
        activeDays: 4,
        longestStreak: 3,
        contributions: 48,
        commits: 40,
        prs: 4,
        reviews: 2,
        repos: 3,
      },
      week: {
        activeDays: 1,
        longestStreak: 1,
        contributions: 15,
        commits: 12,
        prs: 2,
        reviews: 1,
        repos: 2,
      },
    });
    expect(seen).toHaveLength(1);
    expect(seen[0].auth).toBe("Bearer tok");
    expect(JSON.parse(seen[0].body).variables).toEqual({
      login: "octo",
      yearSince: "2025-12-18T12:00:00.000Z",
      monthSince: "2026-11-18T12:00:00.000Z",
      weekSince: "2026-12-11T12:00:00.000Z",
    });
  });

  it("refuses a token that belongs to someone else", async () => {
    const err = await rejects(fetchActivityStats("someone", { token: "tok", requireOwnToken: true, now, fetchImpl: mockFetch([response]) }));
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

  it("asks the user to sign in again when GitHub rejects the token", async () => {
    const err = await rejects(fetchActivityStats("octo", { token: "old", requireOwnToken: true, now, fetchImpl: mockFetch([new Response("", { status: 401 })]) }));
    expect(err).toMatchObject({ status: 401, code: "sign_in_required" });
  });

  it("treats other GitHub failures as temporary", async () => {
    const err = await rejects(fetchActivityStats("octo", { token: "t", requireOwnToken: true, now, fetchImpl: mockFetch([new Response("{}", { status: 502 })]) }));
    expect(err).toMatchObject({ status: 503, code: "github_unavailable" });
  });
});

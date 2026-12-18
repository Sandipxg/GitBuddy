/**
 * Activity stats for the leaderboard from GitHub's GraphQL API (D-018).
 *
 *  - Active days: days in the last 365 with more contributions than commits
 *    to the profile-README repo (`login/login`), so README bots don't count.
 *  - Streak: the current run of active days (see currentStreak).
 *  - Commits, PRs, reviews: lifetime, summed over every contribution year.
 *    If that second request fails we fail too, rather than save last year's
 *    numbers as lifetime ones.
 *  - Repos: repositories committed to in the last year.
 *
 * Runs with the signed-in user's own GitHub token, so private contributions
 * they've chosen to show on their profile count, and the quota is theirs.
 *
 * Portions of this file are adapted from code under the following licence:
 *
 * MIT License
 *
 * Copyright (c) 2025 Priyanshu Doshi
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import { LeaderboardError, type FetchedProfile } from "./leaderboard.js";
import { currentStreak, profileReadmeCommits, type RepoCommitContributions } from "./scoring.js";

const STATS_QUERY = `
query GitBuddyLeaderboard($login: String!, $yearAgo: DateTime!) {
  viewer { login }
  user(login: $login) {
    login
    name
    avatarUrl
    year: contributionsCollection(from: $yearAgo) {
      contributionYears
      totalRepositoriesWithContributedCommits
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 10) {
        repository { nameWithOwner }
        contributions(first: 100, orderBy: { field: OCCURRED_AT, direction: DESC }) { nodes { occurredAt commitCount } }
      }
    }
  }
}`;

interface Totals {
  totalCommitContributions: number;
  totalPullRequestContributions: number;
  totalPullRequestReviewContributions: number;
}

interface StatsData {
  viewer: { login: string } | null;
  user: {
    login: string;
    name: string | null;
    avatarUrl: string;
    year: {
      contributionYears: number[];
      totalRepositoriesWithContributedCommits: number;
      contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
      commitContributionsByRepository: RepoCommitContributions[];
    };
  } | null;
}

export interface StatsOptions {
  token: string;
  /** When true, the token must belong to `login` (production: users rank only themselves). */
  requireOwnToken: boolean;
  fetchImpl?: typeof fetch;
  now?: Date;
}

const unavailable = () =>
  new LeaderboardError(503, "github_unavailable", "GitHub isn't answering right now. Please try again in a few minutes.");

async function graphql<T>(query: string, variables: Record<string, unknown>, opts: StatsOptions): Promise<T> {
  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.token}`,
        "Content-Type": "application/json",
        "User-Agent": "GitBuddy-leaderboard",
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw unavailable();
  }
  if (res.status === 401) {
    throw new LeaderboardError(401, "sign_in_required", "Your GitHub sign-in has expired. Sign in again to check your rank.");
  }
  if (!res.ok) throw unavailable();
  const body = (await res.json().catch(() => null)) as { data?: T; errors?: { type?: string }[] } | null;
  if (!body?.data) {
    if (body?.errors?.some((e) => e.type === "NOT_FOUND")) return { user: null } as T;
    throw unavailable();
  }
  return body.data;
}

export async function fetchActivityStats(login: string, opts: StatsOptions): Promise<FetchedProfile> {
  const now = opts.now ?? new Date();
  const yearAgo = new Date(now.getTime() - 365 * 86_400_000).toISOString();
  const data = await graphql<StatsData>(STATS_QUERY, { login, yearAgo }, opts);

  if (opts.requireOwnToken && data.viewer?.login.toLowerCase() !== login.toLowerCase()) {
    throw new LeaderboardError(403, "token_mismatch", "That GitHub token isn't yours. Sign out and sign in again.");
  }
  const user = data.user;
  if (!user) {
    // `user(login:)` only resolves personal accounts; organizations come back null too.
    throw new LeaderboardError(404, "not_found", `There's no GitHub user called @${login}.`);
  }

  const readmeByDay = profileReadmeCommits(user.login, user.year.commitContributionsByRepository);
  const activeDays = user.year.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.contributionCount > (readmeByDay.get(d.date) ?? 0))
    .map((d) => d.date);

  const years = user.year.contributionYears.filter((y) => Number.isInteger(y));
  let commits = 0;
  let prs = 0;
  let reviews = 0;
  if (years.length > 0) {
    const fields = years
      .map(
        (y) =>
          `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions totalPullRequestContributions totalPullRequestReviewContributions }`,
      )
      .join(" ");
    const all = await graphql<{ user: Record<string, Totals> | null }>(
      `query GitBuddyLifetime($login: String!) { user(login: $login) { ${fields} } }`,
      { login: user.login },
      opts,
    );
    if (!all.user) throw unavailable();
    for (const t of Object.values(all.user)) {
      commits += t.totalCommitContributions ?? 0;
      prs += t.totalPullRequestContributions ?? 0;
      reviews += t.totalPullRequestReviewContributions ?? 0;
    }
  }

  return {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    activeDays: activeDays.length,
    streak: currentStreak(activeDays, now),
    commits,
    prs,
    reviews,
    repos: user.year.totalRepositoriesWithContributedCommits ?? 0,
  };
}

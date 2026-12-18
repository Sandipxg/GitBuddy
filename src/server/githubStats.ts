/**
 * The last 12 months of a user's GitHub activity, for the leaderboard (D-018).
 *
 * One GraphQL request, made with the signed-in user's own token: the quota is
 * theirs, and private contributions they've chosen to show on their profile
 * count. The token is used for this request only and never stored.
 */
import { LeaderboardError, type FetchedProfile } from "./leaderboard.js";
import { currentStreak, longestStreak, type CalendarDay } from "./scoring.js";

const QUERY = `
query GitBuddyActivity($login: String!, $since: DateTime!) {
  viewer { login }
  user(login: $login) {
    login
    name
    avatarUrl
    contributionsCollection(from: $since) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

interface Activity {
  viewer: { login: string } | null;
  user: {
    login: string;
    name: string | null;
    avatarUrl: string;
    contributionsCollection: {
      totalCommitContributions: number;
      totalPullRequestContributions: number;
      totalPullRequestReviewContributions: number;
      totalRepositoriesWithContributedCommits: number;
      contributionCalendar: {
        totalContributions: number;
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      };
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

const githubDown = () =>
  new LeaderboardError(503, "github_unavailable", "GitHub isn't answering right now. Please try again in a few minutes.");

export async function fetchActivityStats(login: string, opts: StatsOptions): Promise<FetchedProfile> {
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - 365 * 86_400_000).toISOString();

  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json", "User-Agent": "GitBuddy-leaderboard" },
      body: JSON.stringify({ query: QUERY, variables: { login, since } }),
    });
  } catch {
    throw githubDown();
  }
  if (res.status === 401) {
    throw new LeaderboardError(401, "sign_in_required", "Your GitHub sign-in has expired. Sign in again to check your rank.");
  }
  if (!res.ok) throw githubDown();

  const body = (await res.json().catch(() => null)) as { data?: Activity; errors?: { type?: string }[] } | null;
  const notFound = body?.errors?.some((e) => e.type === "NOT_FOUND") ?? false;
  if (!body?.data && !notFound) throw githubDown();

  if (opts.requireOwnToken && body?.data?.viewer?.login.toLowerCase() !== login.toLowerCase()) {
    throw new LeaderboardError(403, "token_mismatch", `You're signed in to GitHub as @${body?.data?.viewer?.login ?? "another account"}. You can only check your own rank.`);
  }
  const user = body?.data?.user;
  if (!user) {
    // `user(login:)` resolves personal accounts only; organizations come back null too.
    throw new LeaderboardError(404, "not_found", `There's no GitHub user called @${login}.`);
  }

  const c = user.contributionsCollection;
  const weeks = c.contributionCalendar.weeks;
  const days: CalendarDay[] = weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));

  return {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    activeWeeks: weeks.filter((w) => w.contributionDays.some((d) => d.contributionCount > 0)).length,
    currentStreak: currentStreak(days, now),
    longestStreak: longestStreak(days),
    contributions: c.contributionCalendar.totalContributions,
    commits: c.totalCommitContributions,
    prs: c.totalPullRequestContributions,
    reviews: c.totalPullRequestReviewContributions,
    repos: c.totalRepositoriesWithContributedCommits,
  };
}

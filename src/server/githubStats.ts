/**
 * The last 12 months (plus 30-day and 7-day slices) of a user's GitHub activity,
 * for the leaderboard (D-018, D-020).
 *
 * One GraphQL request using aliased `contributionsCollection` fields, made with
 * the signed-in user's own token: the quota is theirs, and private contributions
 * they've chosen to show on their profile count. The token is used for this
 * request only and never stored.
 */
import { LeaderboardError, type FetchedProfile } from "./leaderboard.js";
import { currentStreak, longestStreak, sliceCalendarDays, type CalendarDay, type PeriodActivity } from "./scoring.js";

const DAY_MS = 86_400_000;

const QUERY = `
query GitBuddyActivity($login: String!, $yearSince: DateTime!, $monthSince: DateTime!, $weekSince: DateTime!) {
  viewer { login }
  user(login: $login) {
    login
    name
    avatarUrl
    year: contributionsCollection(from: $yearSince) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    month: contributionsCollection(from: $monthSince) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
      }
    }
    week: contributionsCollection(from: $weekSince) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
      }
    }
  }
}`;

interface CollectionTotals {
  totalCommitContributions: number;
  totalPullRequestContributions: number;
  totalPullRequestReviewContributions: number;
  totalRepositoriesWithContributedCommits: number;
  contributionCalendar: {
    totalContributions: number;
  };
}

interface Activity {
  viewer: { login: string } | null;
  user: {
    login: string;
    name: string | null;
    avatarUrl: string;
    year: CollectionTotals & {
      contributionCalendar: {
        totalContributions: number;
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      };
    };
    month: CollectionTotals;
    week: CollectionTotals;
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

function buildPeriodActivity(totals: CollectionTotals, days: CalendarDay[], windowDays: number, now: Date): PeriodActivity {
  const sliced = sliceCalendarDays(days, windowDays, now);
  return {
    activeDays: sliced.filter((d) => d.count > 0).length,
    longestStreak: longestStreak(sliced),
    contributions: totals.contributionCalendar.totalContributions,
    commits: totals.totalCommitContributions,
    prs: totals.totalPullRequestContributions,
    reviews: totals.totalPullRequestReviewContributions,
    repos: totals.totalRepositoriesWithContributedCommits,
  };
}

export async function fetchActivityStats(login: string, opts: StatsOptions): Promise<FetchedProfile> {
  const now = opts.now ?? new Date();
  const yearSince = new Date(now.getTime() - 365 * DAY_MS).toISOString();
  const monthSince = new Date(now.getTime() - 30 * DAY_MS).toISOString();
  const weekSince = new Date(now.getTime() - 7 * DAY_MS).toISOString();

  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json", "User-Agent": "GitBuddy-leaderboard" },
      body: JSON.stringify({ query: QUERY, variables: { login, yearSince, monthSince, weekSince } }),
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

  const c = user.year;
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
    month: buildPeriodActivity(user.month, days, 30, now),
    week: buildPeriodActivity(user.week, days, 7, now),
  };
}

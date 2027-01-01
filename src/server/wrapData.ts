/**
 * GitHub Wrap data (T-045): the GraphQL request for a calendar year and the
 * pure functions that turn GitHub's answer into the story's numbers.
 * Shared by the browser (src/lib/wrap.ts) and the server (api/wrap.ts), so it
 * only imports other server-safe modules.
 */
import { longestStreak, type CalendarDay } from "./scoring.js";

export const WRAP_QUERY = `
query GitBuddyWrap($login: String!, $from: DateTime!, $to: DateTime!) {
  viewer { login }
  user(login: $login) {
    login
    name
    avatarUrl
    createdAt
    followers { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      totalRepositoriesWithContributedCommits
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner isPrivate primaryLanguage { name color } }
        contributions { totalCount }
      }
      pullRequestContributions(first: 100) {
        totalCount
        nodes { pullRequest { merged repository { owner { login avatarUrl } } } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes { name createdAt stargazerCount primaryLanguage { name color } }
    }
  }
}`;

export interface WrapUserData {
  login: string;
  name: string | null;
  avatarUrl: string;
  createdAt: string;
  followers: { totalCount: number };
  contributionsCollection: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalIssueContributions: number;
    totalPullRequestReviewContributions: number;
    totalRepositoriesWithContributedCommits: number;
    restrictedContributionsCount: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
    };
    commitContributionsByRepository: {
      repository: { nameWithOwner: string; isPrivate: boolean; primaryLanguage: { name: string; color: string | null } | null };
      contributions: { totalCount: number };
    }[];
    pullRequestContributions: {
      totalCount: number;
      nodes: ({ pullRequest: { merged: boolean; repository: { owner: { login: string; avatarUrl?: string } } } | null } | null)[];
    };
  };
  repositories: { nodes: ({ name?: string; createdAt: string; stargazerCount: number; primaryLanguage?: { name: string; color: string | null } | null } | null)[] };
}

export type ArchetypeId = "quiet" | "reviewer" | "explorer" | "machine" | "weekend" | "hunter" | "starter" | "builder";

export interface Archetype {
  id: ArchetypeId;
  title: string;
  line: string;
}

export interface WrapRepo {
  name: string;
  commits: number;
  language: string | null;
  color: string | null;
}

export interface WrapNewRepo {
  name: string;
  stars: number;
  language: string | null;
  color: string | null;
}

/** Someone else's account (person or organization) where the user's pull requests landed. */
export interface WrapPrOwner {
  login: string;
  avatarUrl: string | null;
  prs: number;
}

export interface WrapLanguage {
  name: string;
  color: string;
  commits: number;
  share: number; // 0..1
}

export interface Wrap {
  year: number;
  login: string;
  name: string | null;
  avatarUrl: string;
  /** True while the year is still running (numbers are "so far"). */
  partial: boolean;
  total: number;
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
  reposContributed: number;
  privateContributions: number;
  /** Every day of the year, in order. */
  days: CalendarDay[];
  activeDays: number;
  daysInYear: number;
  longestStreak: number;
  busiestDay: CalendarDay | null;
  /** Contributions per month, January first. */
  months: number[];
  busiestMonth: number;
  /** Contributions per weekday, Sunday first. */
  weekdays: number[];
  favoriteWeekday: number;
  weekendShare: number;
  topRepos: WrapRepo[];
  languages: WrapLanguage[];
  mergedPrs: number;
  externalPrs: number;
  /** Pull requests looked at for merged / outside counts (GitHub returns up to 100). */
  prsSampled: number;
  /** Accounts other than the user's own that received their pull requests, most first. */
  prOwners: WrapPrOwner[];
  newRepos: number;
  newRepoStars: number;
  /** Repositories created this year, most stars first. */
  newRepoList: WrapNewRepo[];
  archetype: Archetype;
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The year a wrap is about by default: the current one in December, otherwise the last one. */
export function defaultWrapYear(now = new Date()): number {
  return now.getUTCMonth() === 11 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

/** A year GitHub can answer for (GitHub launched in 2008). */
export function parseWrapYear(raw: string | null | undefined, now = new Date()): number | null {
  if (!raw || !/^\d{4}$/.test(raw)) return null;
  const y = Number(raw);
  return y >= 2008 && y <= now.getUTCFullYear() ? y : null;
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export function pickArchetype(s: {
  total: number;
  prs: number;
  reviews: number;
  issues: number;
  externalPrs: number;
  longestStreak: number;
  weekendShare: number;
  newRepos: number;
}): Archetype {
  if (s.total === 0) return { id: "quiet", title: "The Quiet Year", line: "Nothing public this year. Every streak starts with a single day." };
  if (s.reviews >= 20 && s.reviews >= s.prs) return { id: "reviewer", title: "The Reviewer", line: "You read more code than most people write, and left it better." };
  if (s.externalPrs >= 10 || (s.prs >= 5 && s.externalPrs / s.prs >= 0.5)) return { id: "explorer", title: "The Open Source Explorer", line: "Other people's projects are better because you showed up." };
  if (s.longestStreak >= 30) return { id: "machine", title: "The Machine", line: "Day after day after day. Consistency is your superpower." };
  if (s.weekendShare >= 0.4 && s.total >= 30) return { id: "weekend", title: "The Weekend Warrior", line: "Saturdays and Sundays were for shipping." };
  if (s.issues >= 10 && s.issues > s.prs) return { id: "hunter", title: "The Bug Hunter", line: "You found the problems before anyone else did." };
  if (s.newRepos >= 8) return { id: "starter", title: "The Idea Machine", line: "New repo, new idea, again and again." };
  return { id: "builder", title: "The Builder", line: "Commit by commit, you built something real." };
}

/** Turns GitHub's answer into the story's numbers. */
export function buildWrap(user: WrapUserData, year: number, now = new Date()): Wrap {
  const c = user.contributionsCollection;
  const prefix = `${year}-`;
  const days: CalendarDay[] = c.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })))
    .filter((d) => d.date.startsWith(prefix));

  const months = Array<number>(12).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let busiestDay: CalendarDay | null = null;
  for (const d of days) {
    const date = new Date(`${d.date}T00:00:00Z`);
    months[date.getUTCMonth()] += d.count;
    weekdays[date.getUTCDay()] += d.count;
    if (d.count > 0 && (!busiestDay || d.count > busiestDay.count)) busiestDay = d;
  }
  const total = c.contributionCalendar.totalContributions;
  const sum = weekdays.reduce((a, b) => a + b, 0);
  const argmax = (xs: number[]) => xs.reduce((best, v, i) => (v > xs[best] ? i : best), 0);

  const repoRows = c.commitContributionsByRepository
    .map((r) => ({
      name: r.repository.isPrivate ? "A private repository" : r.repository.nameWithOwner,
      commits: r.contributions.totalCount,
      language: r.repository.primaryLanguage?.name ?? null,
      color: r.repository.primaryLanguage?.color ?? null,
    }))
    .sort((a, b) => b.commits - a.commits);

  const byLang = new Map<string, { color: string; commits: number }>();
  for (const r of repoRows) {
    if (!r.language) continue;
    const cur = byLang.get(r.language) ?? { color: r.color ?? "#8b8b99", commits: 0 };
    cur.commits += r.commits;
    byLang.set(r.language, cur);
  }
  const langTotal = [...byLang.values()].reduce((a, l) => a + l.commits, 0);
  const languages = [...byLang.entries()]
    .map(([name, l]) => ({ name, color: l.color, commits: l.commits, share: langTotal ? l.commits / langTotal : 0 }))
    .sort((a, b) => b.commits - a.commits)
    .slice(0, 5);

  const prNodes = c.pullRequestContributions.nodes.flatMap((n) => (n?.pullRequest ? [n.pullRequest] : []));
  const me = user.login.toLowerCase();
  const mergedPrs = prNodes.filter((p) => p.merged).length;
  const externalPrs = prNodes.filter((p) => p.repository.owner.login.toLowerCase() !== me).length;

  const owners = new Map<string, WrapPrOwner>();
  for (const p of prNodes) {
    const o = p.repository.owner;
    if (o.login.toLowerCase() === me) continue;
    const cur = owners.get(o.login) ?? { login: o.login, avatarUrl: o.avatarUrl ?? null, prs: 0 };
    cur.prs++;
    owners.set(o.login, cur);
  }
  const prOwners = [...owners.values()].sort((a, b) => b.prs - a.prs);

  const created = user.repositories.nodes.flatMap((r) => (r && r.createdAt.startsWith(prefix) ? [r] : []));
  const newRepoList = created
    .map((r) => ({ name: r.name ?? "repository", stars: r.stargazerCount, language: r.primaryLanguage?.name ?? null, color: r.primaryLanguage?.color ?? null }))
    .sort((a, b) => b.stars - a.stars);
  const streak = longestStreak(days);
  const weekendShare = sum ? (weekdays[0] + weekdays[6]) / sum : 0;

  return {
    year,
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    partial: year >= now.getUTCFullYear(),
    total,
    commits: c.totalCommitContributions,
    prs: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    reviews: c.totalPullRequestReviewContributions,
    reposContributed: c.totalRepositoriesWithContributedCommits,
    privateContributions: c.restrictedContributionsCount,
    days,
    activeDays: days.filter((d) => d.count > 0).length,
    daysInYear: isLeap(year) ? 366 : 365,
    longestStreak: streak,
    busiestDay,
    months,
    busiestMonth: argmax(months),
    weekdays,
    favoriteWeekday: argmax(weekdays),
    weekendShare,
    topRepos: repoRows.slice(0, 3),
    languages,
    mergedPrs,
    externalPrs,
    prsSampled: prNodes.length,
    prOwners,
    newRepos: created.length,
    newRepoList,
    newRepoStars: created.reduce((a, r) => a + r.stargazerCount, 0),
    archetype: pickArchetype({
      total,
      prs: c.totalPullRequestContributions,
      reviews: c.totalPullRequestReviewContributions,
      issues: c.totalIssueContributions,
      externalPrs,
      longestStreak: streak,
      weekendShare,
      newRepos: created.length,
    }),
  };
}

export type WrapFetchErrorKind = "unauthorized" | "rate_limited" | "not_found" | "network" | "unknown";

export class WrapFetchError extends Error {
  constructor(
    readonly kind: WrapFetchErrorKind,
    message: string,
    readonly status = 0,
  ) {
    super(message);
    this.name = "WrapFetchError";
  }
}

export interface WrapFetchOptions {
  token: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/** GitHub's answer for one user's calendar year, plus who the token belongs to. */
export async function fetchWrapUser(login: string, year: number, opts: WrapFetchOptions): Promise<{ viewer: string | null; user: WrapUserData }> {
  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json", "User-Agent": "GitBuddy-wrap" },
      body: JSON.stringify({
        query: WRAP_QUERY,
        variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
      }),
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new WrapFetchError("network", "Could not reach GitHub. Check your connection and try again.");
  }
  if (res.status === 401) throw new WrapFetchError("unauthorized", "Your GitHub sign-in has expired. Sign out and sign in again.", 401);
  if (res.status === 403 || res.status === 429) throw new WrapFetchError("rate_limited", "GitHub's API rate limit was reached.", res.status);
  if (!res.ok) throw new WrapFetchError("unknown", `GitHub returned an error (${res.status}).`, res.status);

  const body = (await res.json().catch(() => null)) as
    | { data?: { viewer?: { login: string } | null; user: WrapUserData | null }; errors?: { type?: string; message?: string }[] }
    | null;
  const user = body?.data?.user;
  if (!user) {
    if (body?.errors?.some((e) => e.type === "NOT_FOUND") || body?.data) throw new WrapFetchError("not_found", "That GitHub user doesn't exist.", 404);
    if (body?.errors?.some((e) => e.type === "RATE_LIMITED")) throw new WrapFetchError("rate_limited", "GitHub's API rate limit was reached.", 403);
    throw new WrapFetchError("unknown", body?.errors?.[0]?.message ?? "GitHub couldn't build this wrap.");
  }
  return { viewer: body?.data?.viewer?.login ?? null, user };
}

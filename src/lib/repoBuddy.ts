import { median } from "./stats";
import type { CommitWeek, DiscoverRepo, RepoDetails, RepoInsights, RepoIssue, RepoPull } from "./types";

const DAY = 24 * 3600 * 1000;
const daysBetween = (from: string | number, to: number) => (to - new Date(from).getTime()) / DAY;

/* ----------------------------------------------------------------------------
 * Activity
 * ------------------------------------------------------------------------- */

/** Split weeks across UTC month boundaries, including the current month to date. */
export function monthlyActivity(weeks: CommitWeek[], now = Date.now()) {
  const today = new Date(now);
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const months = Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(year, month - 11 + i, 1));
    return {
      start: start.getTime(),
      label: start.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" }),
      commits: 0,
    };
  });
  for (const { week, days } of weeks) {
    days.forEach((count, offset) => {
      const time = week * 1000 + offset * DAY;
      if (time > now) return;
      const date = new Date(time);
      const index = 11 + (date.getUTCFullYear() - year) * 12 + date.getUTCMonth() - month;
      if (months[index]) months[index].commits += count;
    });
  }
  return months;
}

/** Twelve Sunday-starting UTC weeks, including the current partial week. */
export function weeklyActivity(weeks: CommitWeek[], now = Date.now()) {
  const today = new Date(now);
  const sunday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - today.getUTCDay());
  const byWeek = new Map(weeks.map(({ week, days }) => [week * 1000, days]));
  return Array.from({ length: 12 }, (_, i) => {
    const start = sunday - (11 - i) * 7 * DAY;
    const days = byWeek.get(start) ?? [];
    return {
      start,
      label: new Date(start).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }),
      commits: days.reduce((sum, count, offset) => start + offset * DAY <= now ? sum + count : sum, 0),
    };
  });
}

export interface ActivityStats {
  /** Days since the most recent commit on the default branch (falls back to pushed_at). */
  daysSinceLastCommit: number | null;
  commits30d: number;
  commits90d: number;
  /** True when every fetched commit (the API sample is 100) is inside 90 days, so the real count is higher. */
  commits90dCapped: boolean;
  /** Distinct commit authors in the last 90 days (from the sample). */
  activeAuthors90d: number;
  /** Commits per week, oldest first, for the last `weeks` weeks. */
  weekly: { week: string; commits: number }[];
}

export function activityStats(data: RepoInsights, now = Date.now(), weeks = 12): ActivityStats {
  const commits = data.commits ?? [];
  const dated = commits.filter((c) => c.date);
  const last = dated[0]?.date ?? data.repo.pushed_at;
  const in90 = dated.filter((c) => daysBetween(c.date, now) <= 90);

  const weekly = Array.from({ length: weeks }, (_, i) => {
    const end = now - (weeks - 1 - i) * 7 * DAY;
    const start = end - 7 * DAY;
    const count = dated.filter((c) => {
      const t = new Date(c.date).getTime();
      return t > start && t <= end;
    }).length;
    return { week: new Date(start + DAY).toLocaleDateString(undefined, { month: "short", day: "numeric" }), commits: count };
  });

  return {
    daysSinceLastCommit: last ? Math.max(0, Math.floor(daysBetween(last, now))) : null,
    commits30d: dated.filter((c) => daysBetween(c.date, now) <= 30).length,
    commits90d: in90.length,
    commits90dCapped: dated.length >= 100 && in90.length === dated.length,
    activeAuthors90d: new Set(in90.map((c) => c.author?.toLowerCase()).filter(Boolean)).size,
    weekly,
  };
}

/* ----------------------------------------------------------------------------
 * Pull requests
 * ------------------------------------------------------------------------- */

const INSIDERS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
const isBot = (login: string | null) => !!login && /\[bot\]$|^dependabot|^renovate/i.test(login);

export interface PullStats {
  /** Recently closed PRs considered (bots excluded). */
  sample: number;
  merged: number;
  /** merged / sample, 0–1, or null without data. */
  mergeRate: number | null;
  /** Median days from opening to merge. */
  medianMergeDays: number | null;
  /** Merged PRs from people outside the core team. */
  outsideMerged: number;
  /**
   * Different people outside the core team with a merged PR. First-timers can't be
   * counted here: GitHub changes their association to CONTRIBUTOR once a PR is merged.
   */
  outsideContributors: number;
}

export function pullStats(pulls: RepoPull[] | null): PullStats {
  const list = (pulls ?? []).filter((p) => !isBot(p.author));
  const merged = list.filter((p) => p.merged_at);
  const outside = merged.filter((p) => !INSIDERS.has(p.association));
  return {
    sample: list.length,
    merged: merged.length,
    mergeRate: list.length ? merged.length / list.length : null,
    medianMergeDays: median(merged.map((p) => daysBetween(p.created_at, new Date(p.merged_at!).getTime()))),
    outsideMerged: outside.length,
    outsideContributors: new Set(outside.map((p) => p.author?.toLowerCase()).filter(Boolean)).size,
  };
}

/* ----------------------------------------------------------------------------
 * Issues
 * ------------------------------------------------------------------------- */

/** Labels projects use for newcomer-friendly work. */
export const BEGINNER_LABEL_RE = /good[\s_-]*first|first[\s_-]*timer|beginner|starter|easy|newcomer|low[\s_-]*hanging|up[\s_-]*for[\s_-]*grabs/i;
export const HELP_LABEL_RE = /help[\s_-]*wanted|contributions?[\s_-]*welcome|pr[\s_-]*welcome/i;

export interface IssueStats {
  sample: number;
  beginner: RepoIssue[];
  /** Beginner issues nobody is assigned to yet. */
  beginnerOpen: RepoIssue[];
  helpWanted: number;
  /** Share (0–1) of issues older than 14 days that have no comment at all. */
  unansweredRate: number | null;
}

export function issueStats(issues: RepoIssue[] | null, now = Date.now()): IssueStats {
  const list = issues ?? [];
  const beginner = list.filter((i) => i.labels.some((l) => BEGINNER_LABEL_RE.test(l)));
  const aged = list.filter((i) => daysBetween(i.created_at, now) > 14);
  return {
    sample: list.length,
    beginner,
    beginnerOpen: beginner.filter((i) => !i.assigned),
    helpWanted: list.filter((i) => i.labels.some((l) => HELP_LABEL_RE.test(l))).length,
    unansweredRate: aged.length >= 5 ? aged.filter((i) => i.comments === 0).length / aged.length : null,
  };
}

/* ----------------------------------------------------------------------------
 * Beginner-friendliness assessment
 * ------------------------------------------------------------------------- */

export type CheckStatus = "good" | "ok" | "bad" | "unknown";

export interface Check {
  id: "activity" | "maintainers" | "issues" | "onboarding" | "community";
  label: string;
  status: CheckStatus;
  points: number;
  max: number;
  detail: string;
}

export type VerdictId = "great" | "good" | "maybe" | "avoid";

export interface Verdict {
  id: VerdictId;
  title: string;
  summary: string;
}

export interface Assessment {
  score: number;
  verdict: Verdict;
  checks: Check[];
  /** Things a newcomer should know, independent of the score. */
  warnings: string[];
  activity: ActivityStats;
  pulls: PullStats;
  issues: IssueStats;
}

const status = (points: number, max: number): CheckStatus =>
  points >= max * 0.7 ? "good" : points >= max * 0.35 ? "ok" : "bad";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function ageLabel(days: number): string {
  if (days < 1) return "today";
  if (days < 2) return "yesterday";
  if (days < 60) return `${Math.round(days)} days ago`;
  if (days < 730) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

export const VERDICTS: Record<VerdictId, Omit<Verdict, "id">> = {
  great: { title: "Great first project", summary: "Active, welcoming and has work set aside for newcomers. Go for it." },
  good: { title: "Good fit", summary: "A solid place to contribute. Read the guidelines and pick an issue." },
  maybe: { title: "Possible, with patience", summary: "You can contribute, but expect slower reviews or less guidance." },
  avoid: { title: "Not ideal for beginners", summary: "Inactive, closed to changes or missing the basics. Look for an alternative." },
};

export function verdictFor(score: number): VerdictId {
  return score >= 75 ? "great" : score >= 55 ? "good" : score >= 35 ? "maybe" : "avoid";
}

export function assessRepo(data: RepoInsights, now = Date.now()): Assessment {
  const { repo, community, contributors } = data;
  const activity = activityStats(data, now);
  const pulls = pullStats(data.closedPulls);
  const issues = issueStats(data.openIssues, now);
  const checks: Check[] = [];

  // 1. Activity (25)
  {
    const d = activity.daysSinceLastCommit;
    const pts = d === null ? 0 : d <= 7 ? 25 : d <= 30 ? 20 : d <= 90 ? 12 : d <= 180 ? 5 : 0;
    const commits = `${activity.commits90dCapped ? "100+" : activity.commits90d} commits in 90 days`;
    checks.push({
      id: "activity",
      label: "Actively maintained",
      status: d === null ? "unknown" : status(pts, 25),
      points: pts,
      max: 25,
      detail: d === null ? "No commit history available." : `Last commit ${ageLabel(d)} · ${commits}.`,
    });
  }

  // 2. Maintainer responsiveness (20)
  {
    let pts = 0;
    const parts: string[] = [];
    if (pulls.sample > 0) {
      const r = pulls.mergeRate ?? 0;
      pts += r >= 0.6 ? 10 : r >= 0.35 ? 6 : r > 0 ? 3 : 0;
      parts.push(`${Math.round(r * 100)}% of recent PRs merged`);
      const m = pulls.medianMergeDays;
      if (m !== null) {
        pts += m <= 3 ? 6 : m <= 14 ? 4 : m <= 45 ? 2 : 0;
        parts.push(`median ${m < 1 ? "under a day" : `${Math.round(m)} day${Math.round(m) === 1 ? "" : "s"}`} to merge`);
      }
      pts += pulls.outsideMerged >= 3 ? 4 : pulls.outsideMerged >= 1 ? 2 : 0;
      parts.push(`${plural(pulls.outsideMerged, "merge")} from outside contributors`);
    }
    checks.push({
      id: "maintainers",
      label: "Maintainers review & merge",
      status: pulls.sample === 0 ? (data.closedPulls === null ? "unknown" : "bad") : status(pts, 20),
      points: pts,
      max: 20,
      detail: pulls.sample === 0 ? "No recently closed pull requests to judge from." : `${parts.join(" · ")}.`,
    });
  }

  // 3. Beginner issues (20)
  {
    const n = issues.beginnerOpen.length;
    const pts = n >= 5 ? 20 : n >= 3 ? 15 : n >= 1 ? 9 : issues.helpWanted > 0 ? 4 : 0;
    checks.push({
      id: "issues",
      label: "Issues for newcomers",
      status: data.openIssues === null ? "unknown" : status(pts, 20),
      points: pts,
      max: 20,
      detail: !repo.has_issues
        ? "Issues are turned off for this repository."
        : n > 0
          ? `${plural(n, "unclaimed beginner issue")}${issues.beginner.length > n ? ` (${issues.beginner.length - n} already assigned)` : ""}${issues.helpWanted ? ` · ${issues.helpWanted} help wanted` : ""}.`
          : issues.helpWanted > 0
            ? `No beginner-labelled issues, but ${issues.helpWanted} marked help wanted.`
            : "No issues labelled for beginners right now.",
    });
  }

  // 4. Onboarding docs (20)
  {
    const has = {
      readme: community?.readme ?? true,
      contributing: !!community?.contributing,
      coc: !!community?.code_of_conduct,
      license: !!(community?.license || repo.license),
      issueTemplate: !!community?.issue_template,
      prTemplate: !!community?.pull_request_template,
    };
    const pts =
      (has.readme ? 4 : 0) +
      (has.contributing ? 6 : 0) +
      (has.coc ? 3 : 0) +
      (has.license ? 4 : 0) +
      (has.issueTemplate ? 2 : 0) +
      (has.prTemplate ? 1 : 0);
    const missing = [
      !has.contributing && "contributing guide",
      !has.license && "licence",
      !has.coc && "code of conduct",
      !has.readme && "README",
    ].filter(Boolean);
    checks.push({
      id: "onboarding",
      label: "Contributor docs",
      status: community === null && !repo.license ? "unknown" : status(pts, 20),
      points: pts,
      max: 20,
      detail: missing.length === 0 ? "README, contributing guide, licence and code of conduct are all there." : `Missing: ${missing.join(", ")}.`,
    });
  }

  // 5. Community (15)
  {
    const people = (contributors ?? []).filter((c) => !c.bot).length;
    const a = activity.activeAuthors90d;
    const pts = (a >= 10 ? 8 : a >= 4 ? 6 : a >= 2 ? 3 : a === 1 ? 1 : 0) + (people >= 50 ? 7 : people >= 15 ? 5 : people >= 5 ? 3 : people >= 2 ? 1 : 0);
    checks.push({
      id: "community",
      label: "Healthy community",
      status: contributors === null && data.commits === null ? "unknown" : status(pts, 15),
      points: pts,
      max: 15,
      detail: `${people >= 100 ? "100+" : people} contributor${people === 1 ? "" : "s"} · ${plural(a, "active author")} in the last 90 days.`,
    });
  }

  let score = checks.reduce((sum, c) => sum + c.points, 0);
  const warnings: string[] = [];

  if (repo.archived) {
    score = Math.min(score, 10);
    warnings.push("This repository is archived (read-only), so it can't accept contributions.");
  }
  if (repo.disabled) {
    score = 0;
    warnings.push("This repository is disabled.");
  }
  if (repo.fork && repo.parent_full_name) {
    warnings.push(`This is a fork. Contributions usually go to the original project, ${repo.parent_full_name}.`);
  }
  if (!repo.license && !community?.license) {
    warnings.push("No licence, so you don't have explicit permission to reuse the code. Contributing is still possible, but ask first.");
  }
  if (repo.stargazers_count >= 30_000) {
    warnings.push("Very popular project: beginner issues get claimed quickly. Comment on an issue and wait to be assigned before starting.");
  }
  if (repo.size > 500 * 1024) {
    warnings.push("Large codebase. Expect a longer setup and spend time reading before changing things.");
  }
  if (issues.unansweredRate !== null && issues.unansweredRate >= 0.5) {
    warnings.push(`${Math.round(issues.unansweredRate * 100)}% of open issues older than two weeks have no reply.`);
  }

  const id = repo.archived || repo.disabled ? "avoid" : verdictFor(score);
  return { score, verdict: { id, ...VERDICTS[id] }, checks, warnings, activity, pulls, issues };
}

/* ----------------------------------------------------------------------------
 * Languages
 * ------------------------------------------------------------------------- */

export function languageShares(languages: Record<string, number>, top = 6): { name: string; percent: number }[] {
  const total = Object.values(languages).reduce((a, b) => a + b, 0);
  if (!total) return [];
  const sorted = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({ name, percent: (bytes / total) * 100 }));
  if (sorted.length <= top) return sorted;
  const rest = sorted.slice(top - 1).reduce((a, l) => a + l.percent, 0);
  return [...sorted.slice(0, top - 1), { name: "Other", percent: rest }];
}

/* ----------------------------------------------------------------------------
 * Discovery
 * ------------------------------------------------------------------------- */

/**
 * What makes a repo newcomer-friendly in the search. GitHub's repository search only counts two
 * issue labels (good first issue, help wanted); the rest are repository topics maintainers add.
 */
export type DiscoverSignal =
  | "good-first-issues"
  | "help-wanted-issues"
  | "beginner-friendly"
  | "first-timers-only"
  | "up-for-grabs"
  | "hacktoberfest"
  | "any";
export type DiscoverSort = "stars" | "forks" | "updated" | "help-wanted-issues";

export const DISCOVER_SIGNALS: { value: DiscoverSignal; label: string; counted: boolean }[] = [
  { value: "good-first-issues", label: "Good first issue", counted: true },
  { value: "help-wanted-issues", label: "Help wanted", counted: true },
  { value: "beginner-friendly", label: "Beginner-friendly", counted: false },
  { value: "first-timers-only", label: "First-timers only", counted: false },
  { value: "up-for-grabs", label: "Up for grabs", counted: false },
  { value: "hacktoberfest", label: "Hacktoberfest", counted: false },
  { value: "any", label: "Any", counted: false },
];

/** "At least N issues" choices for the two counted labels. */
export const MIN_ISSUE_OPTIONS = [1, 3, 5, 10];

export interface DiscoverFilters {
  language: string;
  topic: string;
  /** Star range in GitHub search syntax, e.g. "100..5000" or ">=10000". */
  stars: string;
  signal: DiscoverSignal;
  /** For good first issue / help wanted: at least this many open issues with the label. */
  minIssues: number;
  /** Only repos pushed to within this many days. */
  activeWithinDays: number;
  sort: DiscoverSort;
}

export const DEFAULT_DISCOVER: DiscoverFilters = {
  language: "",
  topic: "",
  stars: "100..5000",
  signal: "good-first-issues",
  minIssues: 3,
  activeWithinDays: 30,
  sort: "stars",
};

const quote = (v: string) => (/\s/.test(v) ? `"${v.replace(/"/g, "")}"` : v);

/** Builds a GitHub search query that only returns active repos with newcomer issues. */
export function buildDiscoverQuery(f: DiscoverFilters, now = Date.now()): string {
  const since = new Date(now - f.activeWithinDays * DAY).toISOString().slice(0, 10);
  const signal = DISCOVER_SIGNALS.find((s) => s.value === f.signal) ?? DISCOVER_SIGNALS[0];
  const min = Number.isInteger(f.minIssues) && f.minIssues >= 1 && f.minIssues <= 100 ? f.minIssues : 3;
  const parts = [
    `stars:${/^(?:\d+\.\.\d+|>=\d+)$/.test(f.stars) ? f.stars : ">=10"}`,
    `pushed:>=${since}`,
    "archived:false",
    "is:public",
  ];
  if (signal.counted) parts.unshift(`${signal.value}:>=${min}`);
  else if (signal.value !== "any") parts.unshift(`topic:${signal.value}`);
  if (f.language.trim()) parts.push(`language:${quote(f.language.trim())}`);
  const topic = f.topic.trim().toLowerCase().replace(/\s+/g, "-");
  if (topic) parts.push(`topic:${topic}`);
  return parts.join(" ");
}

/** Builds a GitHub search query for active, beginner-friendly repositories similar to `repo`. */
export function buildSimilarReposQuery(
  repo: Pick<RepoDetails, "language" | "topics">,
  now = Date.now(),
  activeWithinDays = 90
): string | null {
  const language = repo.language?.trim() ?? "";
  const topics = repo.topics
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
    .filter(Boolean)
    .slice(0, 2);
  if (!language && topics.length === 0) return null;

  const since = new Date(now - activeWithinDays * DAY).toISOString().slice(0, 10);
  const parts = ["good-first-issues:>=1", `pushed:>=${since}`, "archived:false", "fork:false", "is:public"];
  if (language) parts.push(`language:${quote(language)}`);
  for (const t of topics) parts.push(`topic:${t}`);
  return parts.join(" ");
}

/** Excludes the current repository and caps the number of suggested repositories. */
export function filterSimilarRepos(items: DiscoverRepo[], currentFullName: string, limit = 6): DiscoverRepo[] {
  const self = currentFullName.toLowerCase();
  return items.filter((r) => r.full_name.toLowerCase() !== self).slice(0, limit);
}

/** Mid-sized projects are usually the sweet spot: maintained, but not so busy that issues vanish in minutes. */
export const STAR_RANGES = [
  { value: "0..100", label: "Under 100 ★" },
  { value: "10..500", label: "10–500 ★" },
  { value: "100..5000", label: "100–5k ★" },
  { value: "1000..10000", label: "1k–10k ★" },
  { value: "5000..50000", label: "5k–50k ★" },
  { value: ">=10000", label: "10k+ ★" },
  { value: ">=50000", label: "50k+ ★" },
  { value: ">=10", label: "Any size" },
];

export const DISCOVER_LANGUAGES = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Go",
  "Rust",
  "Java",
  "Kotlin",
  "C#",
  "C++",
  "C",
  "PHP",
  "Ruby",
  "Swift",
  "Dart",
  "HTML",
  "CSS",
  "Shell",
  "Vue",
  "Svelte",
  "Jupyter Notebook",
  "R",
  "Julia",
  "Scala",
  "Elixir",
  "Haskell",
  "Clojure",
  "Lua",
  "Perl",
  "Zig",
  "Objective-C",
  "Solidity",
  "PowerShell",
];

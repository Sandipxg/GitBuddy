import type { GitHubRepo, GitHubUser } from "./types";

/* ----------------------------------------------------------------------------
 * Totals
 * ------------------------------------------------------------------------- */

export interface RepoTotals {
  stars: number;
  forks: number;
  watchers: number;
  /** Open issues plus open pull requests: GitHub's open_issues_count counts both. */
  openIssuesAndPulls: number;
  sizeKb: number;
  originalRepos: number;
  forkedRepos: number;
}

export function computeTotals(repos: readonly GitHubRepo[]): RepoTotals {
  const totals: RepoTotals = {
    stars: 0,
    forks: 0,
    watchers: 0,
    openIssuesAndPulls: 0,
    sizeKb: 0,
    originalRepos: 0,
    forkedRepos: 0,
  };
  for (const repo of repos) {
    totals.stars += repo.stargazers_count || 0;
    totals.forks += repo.forks_count || 0;
    totals.watchers += repo.watchers_count || 0;
    totals.openIssuesAndPulls += repo.open_issues_count || 0;
    totals.sizeKb += repo.size || 0;
    if (repo.fork) totals.forkedRepos++;
    else totals.originalRepos++;
  }
  return totals;
}

/* ----------------------------------------------------------------------------
 * Developer score
 * ------------------------------------------------------------------------- */

export const SCORE_WEIGHTS = {
  stars: 2,
  forks: 1,
  followers: 1,
  originalRepos: 3,
} as const;

export interface ScoreBreakdown {
  total: number;
  parts: { key: keyof typeof SCORE_WEIGHTS; label: string; raw: number; weight: number; points: number }[];
}

const SCORE_LABELS: Record<keyof typeof SCORE_WEIGHTS, string> = {
  stars: "Stars",
  forks: "Forks",
  followers: "Followers",
  originalRepos: "Original repos",
};

/**
 * Developer score = stars×2 + forks + followers + original repos×3.
 * Used by both the analyzer and the comparison so numbers always agree.
 */
export function scoreBreakdown(
  user: Pick<GitHubUser, "followers">,
  repos: readonly GitHubRepo[],
): ScoreBreakdown {
  const totals = computeTotals(repos);
  const raw: Record<keyof typeof SCORE_WEIGHTS, number> = {
    stars: totals.stars,
    forks: totals.forks,
    followers: user.followers || 0,
    originalRepos: totals.originalRepos,
  };
  const parts = (Object.keys(SCORE_WEIGHTS) as (keyof typeof SCORE_WEIGHTS)[]).map((key) => ({
    key,
    label: SCORE_LABELS[key],
    raw: raw[key],
    weight: SCORE_WEIGHTS[key],
    points: raw[key] * SCORE_WEIGHTS[key],
  }));
  return { total: parts.reduce((sum, p) => sum + p.points, 0), parts };
}

export function calculateDeveloperScore(
  user: Pick<GitHubUser, "followers"> | null | undefined,
  repos: readonly GitHubRepo[] | null | undefined,
): number {
  if (!user || !repos) return 0;
  return scoreBreakdown(user, repos).total;
}

/** Log-scaled 0–100 score: 0 at 0, monotonic, and smoothly approaches 100. */
export function normalizedScore(points: number): number {
  if (!Number.isFinite(points) || points <= 0) return 0;
  return Math.min(100, Math.round(100 * (1 - Math.exp(-Math.log10(1 + points) / 2.2))));
}

/* ----------------------------------------------------------------------------
 * Tier & persona
 * ------------------------------------------------------------------------- */

export type TierId = "legend" | "elite" | "rising" | "active" | "enthusiast";

export interface Tier {
  id: TierId;
  name: string;
  /** Minimum score (exclusive) to reach this tier. */
  above: number;
}

export const TIERS: readonly Tier[] = [
  { id: "legend", name: "OSS Legend", above: 1000 },
  { id: "elite", name: "Elite Developer", above: 500 },
  { id: "rising", name: "Rising Star", above: 200 },
  { id: "active", name: "Active Contributor", above: 50 },
  { id: "enthusiast", name: "GitHub Enthusiast", above: -Infinity },
];

export function getTier(score: number): Tier {
  return TIERS.find((t) => score > t.above) ?? TIERS[TIERS.length - 1];
}

/** Progress (0–1) from the current tier towards the next one, and that next tier. */
export function tierProgress(score: number): { next: Tier | null; progress: number } {
  const index = TIERS.findIndex((t) => score > t.above);
  if (index <= 0) return { next: null, progress: 1 };
  const current = TIERS[index];
  const next = TIERS[index - 1];
  const floor = Number.isFinite(current.above) ? current.above : 0;
  const span = next.above - floor;
  return { next, progress: Math.min(1, Math.max(0, (score - floor) / span)) };
}

const PERSONA_GROUPS: { persona: string; languages: string[] }[] = [
  { persona: "Frontend Architect", languages: ["JavaScript", "TypeScript", "HTML", "CSS", "Vue", "Svelte", "SCSS"] },
  { persona: "Systems Architect", languages: ["Go", "Rust", "C++", "C", "Java", "Zig", "C#"] },
  { persona: "Data Scientist / AI Dev", languages: ["Python", "R", "Julia", "Jupyter Notebook"] },
  { persona: "Backend Specialist", languages: ["PHP", "Ruby", "Elixir", "Scala"] },
  { persona: "Mobile Developer", languages: ["Swift", "Kotlin", "Dart", "Objective-C"] },
  { persona: "DevOps Engineer", languages: ["Shell", "PowerShell", "Dockerfile", "HCL", "Nix"] },
];

export function getPersona(repos: readonly GitHubRepo[]): string {
  if (repos.length === 0) return "Explorer";
  const [top] = languageStats(repos);
  if (!top) return "Developer";
  const group = PERSONA_GROUPS.find((g) => g.languages.includes(top.name));
  return group ? group.persona : `${top.name} Developer`;
}

/* ----------------------------------------------------------------------------
 * Languages
 * ------------------------------------------------------------------------- */

export interface LanguageStat {
  name: string;
  /** Number of repositories whose primary language this is. */
  value: number;
  /** Share of repositories with a detected language, 0–100. */
  percentage: number;
}

export function languageStats(repos: readonly GitHubRepo[]): LanguageStat[] {
  const counts = new Map<string, number>();
  let total = 0;
  for (const repo of repos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
    total++;
  }
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value, percentage: total ? (value / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

/* ----------------------------------------------------------------------------
 * Timeline & activity
 * ------------------------------------------------------------------------- */

export interface YearCount {
  year: number;
  count: number;
}

/** Repositories created per year, with empty years between first and last filled in with 0. */
export function creationTimeline(repos: readonly GitHubRepo[]): YearCount[] {
  const counts = new Map<number, number>();
  for (const repo of repos) {
    const year = new Date(repo.created_at).getFullYear();
    if (Number.isNaN(year)) continue;
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  if (counts.size === 0) return [];
  const years = [...counts.keys()];
  const min = Math.min(...years);
  const max = Math.max(...years);
  const out: YearCount[] = [];
  for (let y = min; y <= max; y++) out.push({ year: y, count: counts.get(y) ?? 0 });
  return out;
}

/** Number of repositories pushed to within the last `days` days. */
export function recentlyActiveRepos(
  repos: readonly GitHubRepo[],
  days = 90,
  now: number = Date.now(),
): number {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return repos.filter((r) => {
    const t = new Date(r.pushed_at ?? r.updated_at).getTime();
    return !Number.isNaN(t) && t >= cutoff;
  }).length;
}

/** Most recent push/update across all repositories, or null. */
export function lastActivity(repos: readonly GitHubRepo[]): Date | null {
  let latest = -Infinity;
  for (const r of repos) {
    const t = new Date(r.pushed_at ?? r.updated_at).getTime();
    if (!Number.isNaN(t) && t > latest) latest = t;
  }
  return Number.isFinite(latest) ? new Date(latest) : null;
}

/* ----------------------------------------------------------------------------
 * Repository quality audit
 * ------------------------------------------------------------------------- */

export interface RepoAudit {
  total: number;
  originalityRate: number;
  documentationRate: number;
  licenseRate: number;
  homepageRate: number;
  avgStars: number;
  avgForks: number;
  /** Overall 0–100 health grade: average of the four rates. */
  healthScore: number;
}

export function auditRepos(repos: readonly GitHubRepo[]): RepoAudit {
  const total = repos.length;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const totals = computeTotals(repos);
  const originalityRate = pct(totals.originalRepos);
  const documentationRate = pct(repos.filter((r) => r.description?.trim()).length);
  const licenseRate = pct(repos.filter((r) => r.license).length);
  const homepageRate = pct(repos.filter((r) => r.homepage?.trim()).length);
  return {
    total,
    originalityRate,
    documentationRate,
    licenseRate,
    homepageRate,
    avgStars: total ? totals.stars / total : 0,
    avgForks: total ? totals.forks / total : 0,
    healthScore: (originalityRate + documentationRate + licenseRate + homepageRate) / 4,
  };
}

/* ----------------------------------------------------------------------------
 * Misc
 * ------------------------------------------------------------------------- */

export function topRepositories(repos: readonly GitHubRepo[], limit = 5): GitHubRepo[] {
  return [...repos]
    .sort(
      (a, b) =>
        b.stargazers_count + b.forks_count - (a.stargazers_count + a.forks_count) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

/** Whole years since `iso`, at least 1 for any valid date in the past. */
export function accountAgeYears(iso: string | null | undefined, now: number = Date.now()): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(1, Math.floor((now - t) / (365.25 * 24 * 60 * 60 * 1000)));
}

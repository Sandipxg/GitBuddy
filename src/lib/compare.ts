import { auditRepos, computeTotals, recentlyActiveRepos, scoreBreakdown } from "./analytics";
import type { GitHubProfile } from "./types";

export type Side = "first" | "second" | "tie";

export interface ComparedProfile {
  profile: GitHubProfile;
  values: Record<MetricKey, number>;
}

export const COMPARE_METRICS = [
  { key: "public_repos", label: "Repositories" },
  { key: "original_repos", label: "Original repos" },
  { key: "followers", label: "Followers" },
  { key: "following", label: "Following" },
  { key: "public_gists", label: "Gists" },
  { key: "stars", label: "Stars" },
  { key: "forks", label: "Forks" },
  { key: "active_90d", label: "Active repos (90d)" },
  { key: "health", label: "Repo health %" },
  { key: "score", label: "Developer score", featured: true },
] as const;

export type MetricKey = (typeof COMPARE_METRICS)[number]["key"];

export function compareValues(p: GitHubProfile): Record<MetricKey, number> {
  const totals = computeTotals(p.repos);
  return {
    public_repos: p.user.public_repos,
    original_repos: totals.originalRepos,
    followers: p.user.followers,
    following: p.user.following,
    public_gists: p.user.public_gists,
    stars: totals.stars,
    forks: totals.forks,
    active_90d: recentlyActiveRepos(p.repos, 90),
    health: Math.round(auditRepos(p.repos).healthScore),
    score: scoreBreakdown(p.user, p.repos).total,
  };
}

export function winner(a: number, b: number): Side {
  if (a > b) return "first";
  if (b > a) return "second";
  return "tie";
}

/** Count how many metrics (excluding "following", which isn't a merit) each side wins. */
export function tally(a: Record<MetricKey, number>, b: Record<MetricKey, number>) {
  const result = { first: 0, second: 0, tie: 0 };
  for (const m of COMPARE_METRICS) {
    if (m.key === "following") continue;
    result[winner(a[m.key], b[m.key])]++;
  }
  return result;
}

function sideLabel(side: Side, firstLogin: string, secondLogin: string): string {
  if (side === "first") return firstLogin;
  if (side === "second") return secondLogin;
  return "Tie";
}

function sanitizeSegment(name: string): string {
  const s = name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "");
  return s.slice(0, 80) || "export";
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function comparisonExportFilename(
  firstLogin: string,
  secondLogin: string,
  ext: "json" | "csv",
  date = new Date()
): string {
  const a = sanitizeSegment(firstLogin);
  const b = sanitizeSegment(secondLogin);
  const ymd = date.toISOString().slice(0, 10);
  return `github-comparison-${a}-vs-${b}-${ymd}.${ext}`;
}

export function buildComparisonExport(
  first: GitHubProfile,
  second: GitHubProfile,
  generatedAt = new Date().toISOString()
) {
  const a = compareValues(first);
  const b = compareValues(second);
  return {
    generatedAt,
    source: "https://api.github.com",
    developers: {
      first: {
        login: first.user.login,
        name: first.user.name,
        html_url: first.user.html_url,
      },
      second: {
        login: second.user.login,
        name: second.user.name,
        html_url: second.user.html_url,
      },
    },
    tally: tally(a, b),
    overallWinner: sideLabel(winner(a.score, b.score), first.user.login, second.user.login),
    metrics: COMPARE_METRICS.map((m) => ({
      key: m.key,
      label: m.label,
      first: a[m.key],
      second: b[m.key],
      winner: m.key === "following" ? null : sideLabel(winner(a[m.key], b[m.key]), first.user.login, second.user.login),
    })),
  };
}

export function buildComparisonCsv(first: GitHubProfile, second: GitHubProfile): string {
  const a = compareValues(first);
  const b = compareValues(second);
  const header = ["metric", first.user.login, second.user.login, "winner"].map(escapeCsvCell).join(",");
  const rows = COMPARE_METRICS.map((m) => {
    const win = m.key === "following" ? "" : sideLabel(winner(a[m.key], b[m.key]), first.user.login, second.user.login);
    return [m.label, a[m.key], b[m.key], win].map(escapeCsvCell).join(",");
  });
  return [header, ...rows].join("\n");
}

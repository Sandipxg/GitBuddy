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

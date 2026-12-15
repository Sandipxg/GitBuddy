import {
  accountAgeYears,
  auditRepos,
  computeTotals,
  languageStats,
  recentlyActiveRepos,
  topRepositories,
} from "./analytics";
import type { GitHubProfile } from "./types";

export interface Achievement {
  id: string;
  icon: string;
  title: string;
  detail: string;
}

/**
 * Badges earned from public data. Each rule is independent; order is the
 * display order (most impressive first).
 */
export function achievements({ user, repos }: GitHubProfile, now: number = Date.now()): Achievement[] {
  const totals = computeTotals(repos);
  const audit = auditRepos(repos);
  const languages = languageStats(repos);
  const [top] = topRepositories(repos, 1);
  const years = accountAgeYears(user.created_at, now);
  const active = recentlyActiveRepos(repos, 90, now);
  const out: Achievement[] = [];

  if (top && top.stargazers_count >= 10_000) {
    out.push({ id: "mega-star", icon: "🌟", title: "Mega star", detail: `${top.name} has ${top.stargazers_count.toLocaleString("en")} stars` });
  } else if (top && top.stargazers_count >= 1_000) {
    out.push({ id: "star-magnet", icon: "⭐", title: "Star magnet", detail: `${top.name} passed 1,000 stars` });
  } else if (top && top.stargazers_count >= 100) {
    out.push({ id: "rising-repo", icon: "✨", title: "Crowd pleaser", detail: `${top.name} passed 100 stars` });
  }
  if (user.followers >= 10_000) {
    out.push({ id: "influencer", icon: "📣", title: "Influencer", detail: `${user.followers.toLocaleString("en")} followers` });
  } else if (user.followers >= 1_000) {
    out.push({ id: "community", icon: "👥", title: "Community builder", detail: "1,000+ followers" });
  }
  if (totals.forks >= 1_000) {
    out.push({ id: "forked", icon: "🍴", title: "Widely forked", detail: `${totals.forks.toLocaleString("en")} forks across repos` });
  }
  if (languages.length >= 8) {
    out.push({ id: "polyglot", icon: "🧩", title: "Polyglot", detail: `${languages.length} languages in use` });
  }
  if (years >= 10) {
    out.push({ id: "veteran", icon: "🏛️", title: "Veteran", detail: `${years} years on GitHub` });
  }
  if (active >= 5) {
    out.push({ id: "on-fire", icon: "🔥", title: "On fire", detail: `${active} repos pushed in the last 90 days` });
  } else if (active >= 1) {
    out.push({ id: "active", icon: "🟢", title: "Recently active", detail: `${active} repo${active === 1 ? "" : "s"} pushed in the last 90 days` });
  }
  if (repos.length >= 5 && audit.documentationRate >= 90) {
    out.push({ id: "documenter", icon: "📝", title: "Documenter", detail: `${Math.round(audit.documentationRate)}% of repos have a description` });
  }
  if (repos.length >= 5 && audit.licenseRate >= 80) {
    out.push({ id: "licensed", icon: "⚖️", title: "License-conscious", detail: `${Math.round(audit.licenseRate)}% of repos are licensed` });
  }
  if (repos.length >= 5 && audit.homepageRate >= 50) {
    out.push({ id: "shipper", icon: "🚀", title: "Shipper", detail: `${Math.round(audit.homepageRate)}% of repos have a live homepage` });
  }
  if (totals.originalRepos >= 50) {
    out.push({ id: "prolific", icon: "🏗️", title: "Prolific builder", detail: `${totals.originalRepos} original repositories` });
  }
  if (user.hireable) {
    out.push({ id: "hireable", icon: "💼", title: "Open to work", detail: "Marked as available for hire" });
  }
  return out;
}

/* ----------------------------------------------------------------------------
 * Comparison helpers
 * ------------------------------------------------------------------------- */

export interface LanguageOverlap {
  shared: { name: string; first: number; second: number }[];
  onlyFirst: string[];
  onlySecond: string[];
  /** Jaccard similarity of the two language sets, 0–100. */
  similarity: number;
}

export function languageOverlap(a: GitHubProfile, b: GitHubProfile): LanguageOverlap {
  const la = new Map(languageStats(a.repos).map((l) => [l.name, l.percentage]));
  const lb = new Map(languageStats(b.repos).map((l) => [l.name, l.percentage]));
  const shared = [...la.keys()]
    .filter((k) => lb.has(k))
    .map((name) => ({ name, first: la.get(name)!, second: lb.get(name)! }))
    .sort((x, y) => y.first + y.second - (x.first + x.second));
  const union = new Set([...la.keys(), ...lb.keys()]).size;
  return {
    shared,
    onlyFirst: [...la.keys()].filter((k) => !lb.has(k)),
    onlySecond: [...lb.keys()].filter((k) => !la.has(k)),
    similarity: union ? (shared.length / union) * 100 : 0,
  };
}

export interface RadarAxis {
  axis: string;
  first: number;
  second: number;
}

/**
 * Normalised (0–100) skill profile for a radar chart. Popularity metrics are
 * log-scaled so one huge repo doesn't flatten everything else.
 */
export function radarAxes(a: GitHubProfile, b: GitHubProfile, now: number = Date.now()): RadarAxis[] {
  const metric = (p: GitHubProfile) => {
    const t = computeTotals(p.repos);
    const audit = auditRepos(p.repos);
    return {
      Popularity: Math.log10(1 + t.stars),
      Community: Math.log10(1 + p.user.followers),
      Output: Math.log10(1 + t.originalRepos),
      Activity: recentlyActiveRepos(p.repos, 90, now),
      Breadth: languageStats(p.repos).length,
      Quality: audit.healthScore,
    };
  };
  const ma = metric(a);
  const mb = metric(b);
  return (Object.keys(ma) as (keyof typeof ma)[]).map((axis) => {
    const max = Math.max(ma[axis], mb[axis]);
    const norm = (v: number) => (axis === "Quality" ? v : max > 0 ? (v / max) * 100 : 0);
    return { axis, first: Math.round(norm(ma[axis])), second: Math.round(norm(mb[axis])) };
  });
}

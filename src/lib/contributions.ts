import type { LucideIcon } from "lucide-react";
import { findProgram, programsForRepo } from "./programs";
import type { ContributionPR, ContributionRepoMeta, ContributionsData } from "./types";

/** A program (optionally a specific year) that a merged PR counts toward. */
export interface Credit {
  /** e.g. "hacktoberfest-2025", "gssoc-2024", "cncf" */
  key: string;
  programId: string;
  label: string;
  icon: LucideIcon;
  color: string;
}

export interface CreditGroup extends Credit {
  count: number;
  prIds: number[];
}

const GSSOC_LABEL = /gssoc[^0-9]{0,3}(\d{2,4})?/i;
const HACKTOBER_LABEL = /hacktoberfest/i;
/** Programs credited by repository owner / topic (events with seasons are handled separately). */
const ORG_PROGRAMS = new Set(["cncf", "apache", "mozilla", "python"]);

function credit(programId: string, year?: number): Credit {
  const p = findProgram(programId)!;
  return {
    key: year ? `${programId}-${year}` : programId,
    programId,
    label: year ? `${p.short} ${year}` : p.short,
    icon: p.icon,
    color: p.color,
  };
}

/**
 * Programs a merged PR counts toward:
 * - Hacktoberfest: opened in October, and the PR is labelled hacktoberfest(-accepted) or the repo has the topic.
 * - GSSoC: a gssoc label (year taken from labels like "gssoc24" / "GSSoC'25", else the merge year) or a gssoc repo topic.
 * - CNCF / Apache / Mozilla / Python: the repository belongs to the foundation's organizations.
 */
export function prCredits(pr: ContributionPR, meta?: ContributionRepoMeta): Credit[] {
  const topics = meta?.topics ?? [];
  const credits: Credit[] = [];
  const opened = new Date(pr.created_at);

  if (opened.getUTCMonth() === 9 && (pr.labels.some((l) => HACKTOBER_LABEL.test(l)) || topics.some((t) => /^hacktoberfest/.test(t)))) {
    credits.push(credit("hacktoberfest", opened.getUTCFullYear()));
  }

  const gssocLabels = pr.labels.map((l) => l.match(GSSOC_LABEL)).filter((match) => match !== null);
  if (gssocLabels.length || topics.some((t) => /^gssoc/.test(t))) {
    const labelYear = gssocLabels.find((match) => match[1])?.[1];
    const raw = labelYear ?? topics.map((t) => t.match(/^gssoc[-_]?(\d{2,4})/)?.[1]).find(Boolean);
    const year = raw ? (raw.length === 2 ? 2000 + Number(raw) : Number(raw)) : new Date(pr.merged_at).getUTCFullYear();
    credits.push(credit("gssoc", year));
  }

  for (const p of programsForRepo(pr.repo, topics)) {
    if (ORG_PROGRAMS.has(p.id)) credits.push(credit(p.id));
  }
  return credits;
}

const metaFor = (data: ContributionsData, repo: string) => data.repos[repo.toLowerCase()];

/** Credits grouped across all PRs, most PRs first. */
export function creditGroups(data: ContributionsData): CreditGroup[] {
  const groups = new Map<string, CreditGroup>();
  for (const pr of data.prs) {
    for (const c of prCredits(pr, metaFor(data, pr.repo))) {
      const g = groups.get(c.key) ?? { ...c, count: 0, prIds: [] };
      g.count += 1;
      g.prIds.push(pr.id);
      groups.set(c.key, g);
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.key.localeCompare(a.key));
}

export interface RepoContribution {
  repo: string;
  count: number;
  lastMerged: string;
  meta?: ContributionRepoMeta;
}

export interface ContributionSummary {
  repos: RepoContribution[];
  orgs: number;
  firstMerged: string | null;
  lastMerged: string | null;
  /** Merged PRs per month, oldest first, for the last 12 months. */
  monthly: { month: string; prs: number }[];
  languages: { name: string; count: number }[];
}

export function summarize(data: ContributionsData, now = Date.now()): ContributionSummary {
  const byRepo = new Map<string, RepoContribution>();
  for (const pr of data.prs) {
    const r = byRepo.get(pr.repo) ?? { repo: pr.repo, count: 0, lastMerged: pr.merged_at, meta: metaFor(data, pr.repo) };
    r.count += 1;
    if (pr.merged_at > r.lastMerged) r.lastMerged = pr.merged_at;
    byRepo.set(pr.repo, r);
  }
  const repos = [...byRepo.values()].sort((a, b) => b.count - a.count || b.lastMerged.localeCompare(a.lastMerged));
  const dates = data.prs.map((p) => p.merged_at).sort();

  const today = new Date(now);
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (11 - i), 1));
    const key = d.toISOString().slice(0, 7);
    return {
      month: d.toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" }),
      prs: data.prs.filter((p) => p.merged_at.startsWith(key)).length,
    };
  });

  const langs = new Map<string, number>();
  for (const r of repos) if (r.meta?.language) langs.set(r.meta.language, (langs.get(r.meta.language) ?? 0) + r.count);

  return {
    repos,
    orgs: new Set(data.prs.map((p) => p.repo.split("/")[0].toLowerCase())).size,
    firstMerged: dates[0] ?? null,
    lastMerged: dates[dates.length - 1] ?? null,
    monthly,
    languages: [...langs.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  };
}

/** A Markdown list for a CV / README, grouped by repository. */
export function contributionsMarkdown(data: ContributionsData): string {
  const { repos } = summarize(data);
  const lines = [`## Open-source contributions (@${data.login})`, ""];
  const groups = creditGroups(data);
  if (groups.length) lines.push(`Programs: ${groups.map((g) => `${g.label} (${g.count} PR${g.count === 1 ? "" : "s"})`).join(", ")}`, "");
  for (const r of repos) {
    const stars = r.meta ? ` (★ ${r.meta.stargazers_count.toLocaleString("en")})` : "";
    lines.push(`- **[${r.repo}](https://github.com/${r.repo})**${stars}: ${r.count} merged PR${r.count === 1 ? "" : "s"}`);
    for (const pr of data.prs.filter((p) => p.repo === r.repo).slice(0, 5)) {
      lines.push(`  - [${pr.title.replace(/[[\]]/g, "")}](${pr.html_url}) (${pr.merged_at.slice(0, 10)})`);
    }
  }
  if (data.totalMerged > data.prs.length) lines.push("", `_${data.prs.length} most recent of ${data.totalMerged} merged pull requests._`);
  return lines.join("\n");
}

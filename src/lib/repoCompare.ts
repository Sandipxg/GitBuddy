import type { Assessment } from "./repoBuddy";
import type { RepoInsights } from "./types";
import { formatCompact, formatSizeKb } from "./format";

export type Side = "first" | "second";

export interface CompareRow {
  id: string;
  label: string;
  first: number | null;
  second: number | null;
  /** Which direction is better for a newcomer; "none" rows are context only. */
  better: "higher" | "lower" | "none";
  format: (v: number) => string;
  /** Short phrase used in the recommendation, e.g. "more unclaimed beginner issues". */
  reason?: string;
  /** Per-side text overriding `format` (e.g. "100+" for a capped sample). */
  display?: { first?: string; second?: string };
}

/** Text for one side of a row. */
export function cellText(row: CompareRow, side: Side): string {
  const v = row[side];
  return row.display?.[side] ?? (v === null ? "—" : row.format(v));
}

export interface RepoSide {
  data: RepoInsights;
  assessment: Assessment;
}

const pct = (v: number) => `${Math.round(v)}%`;
const days = (v: number) => (v < 1 ? "< 1 day" : `${Math.round(v)} day${Math.round(v) === 1 ? "" : "s"}`);
const num = (v: number) => formatCompact(v);

export function compareRows(a: RepoSide, b: RepoSide): CompareRow[] {
  const people = (s: RepoSide) => (s.data.contributors ? s.data.contributors.filter((c) => !c.bot).length : null);
  const check = (s: RepoSide, id: string) => s.assessment.checks.find((c) => c.id === id)?.points ?? null;
  const rows: CompareRow[] = [
    { id: "score", label: "Beginner score", first: a.assessment.score, second: b.assessment.score, better: "higher", format: (v) => `${v}/100`, reason: "a higher beginner score" },
    { id: "issues", label: "Unclaimed beginner issues", first: a.assessment.issues.beginnerOpen.length, second: b.assessment.issues.beginnerOpen.length, better: "higher", format: num, reason: "more unclaimed beginner issues" },
    { id: "last", label: "Days since last commit", first: a.assessment.activity.daysSinceLastCommit, second: b.assessment.activity.daysSinceLastCommit, better: "lower", format: days, reason: "more recent commits" },
    {
      id: "commits",
      label: "Commits (90 days)",
      first: a.assessment.activity.commits90d,
      second: b.assessment.activity.commits90d,
      better: "higher",
      format: num,
      reason: "more ongoing development",
      display: {
        first: a.assessment.activity.commits90dCapped ? "100+" : undefined,
        second: b.assessment.activity.commits90dCapped ? "100+" : undefined,
      },
    },
    { id: "merge", label: "PR merge rate", first: a.assessment.pulls.mergeRate === null ? null : a.assessment.pulls.mergeRate * 100, second: b.assessment.pulls.mergeRate === null ? null : b.assessment.pulls.mergeRate * 100, better: "higher", format: pct, reason: "a higher share of PRs merged" },
    { id: "speed", label: "Median time to merge", first: a.assessment.pulls.medianMergeDays, second: b.assessment.pulls.medianMergeDays, better: "lower", format: days, reason: "faster reviews" },
    { id: "outsiders", label: "Merges from outsiders", first: a.assessment.pulls.outsideMerged, second: b.assessment.pulls.outsideMerged, better: "higher", format: num, reason: "more merges from outside contributors" },
    { id: "authors", label: "Active authors (90 days)", first: a.assessment.activity.activeAuthors90d, second: b.assessment.activity.activeAuthors90d, better: "higher", format: num, reason: "a more active community" },
    { id: "contributors", label: "Contributors", first: people(a), second: people(b), better: "higher", format: (v) => (v >= 100 ? "100+" : num(v)) },
    { id: "docs", label: "Contributor docs", first: check(a, "onboarding"), second: check(b, "onboarding"), better: "higher", format: (v) => `${v}/20`, reason: "better contributor docs" },
    { id: "stars", label: "Stars", first: a.data.repo.stargazers_count, second: b.data.repo.stargazers_count, better: "none", format: num },
    { id: "size", label: "Codebase size", first: a.data.repo.size, second: b.data.repo.size, better: "none", format: formatSizeKb },
  ];
  return rows;
}

/** Which side wins a row, or null for ties / missing data / context rows. */
export function rowWinner(row: CompareRow): Side | null {
  if (row.better === "none" || row.first === null || row.second === null || row.first === row.second) return null;
  const firstBetter = row.better === "higher" ? row.first > row.second : row.first < row.second;
  return firstBetter ? "first" : "second";
}

export interface Recommendation {
  winner: Side | "tie";
  reasons: string[];
  tally: { first: number; second: number };
}

/**
 * Recommends the better first-contribution target: the beginner score decides
 * unless it is within 5 points, then the row tally (issues first) decides.
 */
export function recommend(rows: CompareRow[]): Recommendation {
  const tally = { first: 0, second: 0 };
  for (const r of rows) {
    const w = rowWinner(r);
    if (w) tally[w] += 1;
  }
  const score = rows.find((r) => r.id === "score")!;
  const issues = rows.find((r) => r.id === "issues")!;
  const gap = (score.first ?? 0) - (score.second ?? 0);

  let winner: Side | "tie";
  if (Math.abs(gap) >= 5) winner = gap > 0 ? "first" : "second";
  else if (tally.first !== tally.second) winner = tally.first > tally.second ? "first" : "second";
  else winner = rowWinner(issues) ?? "tie";

  const reasons =
    winner === "tie"
      ? []
      : rows
          .filter((r) => r.reason && rowWinner(r) === winner)
          .slice(0, 3)
          .map((r) => `${r.reason} (${cellText(r, winner)} vs ${cellText(r, winner === "first" ? "second" : "first")})`);
  return { winner, reasons, tally };
}

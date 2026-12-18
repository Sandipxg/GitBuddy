/**
 * Leaderboard score, tiers, XP/levels, ranking and streaks (D-018).
 *
 * One all-time board. Pure functions: no I/O.
 *
 * Score (0–1000) blends four signals:
 *   consistency 30%  active days in the last year, plus the current streak
 *   impact      30%  pull requests, plus half credit for reviews
 *   volume      25%  commits
 *   breadth     15%  repositories contributed to in the last year
 *
 * Each signal is scored two ways and blended:
 *   absolute  log-scaled progress toward a target, so the 500th commit is
 *             worth less than the 5th and commit spam stops paying
 *   relative  percentile within everyone on the board
 * The relative share grows with the board (0 for a lone user, up to half at
 * 21+), so a small early board isn't decided by a coin-flip percentile.
 * A user with no activity in any signal scores 0.
 *
 * Portions of this file are adapted from code under the following licence:
 *
 * MIT License
 *
 * Copyright (c) 2025 Priyanshu Doshi
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export interface ActivityStats {
  /** Days with at least one contribution in the last 365 days (profile-README commits excluded). */
  activeDays: number;
  /** Current run of consecutive active days ending today or yesterday (UTC). */
  streak: number;
  /** Lifetime totals. */
  commits: number;
  prs: number;
  reviews: number;
  /** Repositories committed to in the last year. */
  repos: number;
}

export const SCORE_WEIGHTS = {
  consistency: 0.3,
  impact: 0.3,
  volume: 0.25,
  breadth: 0.15,
} as const;

type Signal = keyof typeof SCORE_WEIGHTS;
const SIGNALS = Object.keys(SCORE_WEIGHTS) as Signal[];

/** Where each signal's absolute half saturates. Beyond this, more adds nothing. */
export const TARGETS: Record<Signal, number> = { consistency: 365, impact: 300, volume: 2000, breadth: 50 };

const MAX_RELATIVE_WEIGHT = 0.5;
const COHORT_FOR_FULL_RELATIVE = 21;

function finite(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function signals(stats: ActivityStats): Record<Signal, number> {
  return {
    consistency: 0.7 * finite(stats.activeDays) + 0.3 * Math.min(finite(stats.streak), TARGETS.consistency),
    impact: finite(stats.prs) + 0.5 * finite(stats.reviews),
    volume: finite(stats.commits),
    breadth: finite(stats.repos),
  };
}

/** Log-scaled progress toward a target, in [0, 1]. */
export function absoluteProgress(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(1, Math.log1p(finite(value)) / Math.log1p(target));
}

/** Share of the cohort below `value`, counting ties as half, in [0, 1]. */
export function percentile(value: number, cohort: number[]): number {
  if (cohort.length <= 1) return 0.5;
  let below = 0;
  let equal = 0;
  for (const other of cohort) {
    if (other < value) below++;
    else if (other === value) equal++;
  }
  // Exclude the value itself from its own ties.
  return (below + 0.5 * Math.max(0, equal - 1)) / (cohort.length - 1);
}

export function relativeWeight(cohortSize: number): number {
  if (cohortSize <= 1) return 0;
  return Math.min(MAX_RELATIVE_WEIGHT, (MAX_RELATIVE_WEIGHT * (cohortSize - 1)) / (COHORT_FOR_FULL_RELATIVE - 1));
}

/** Score every member of a cohort. Returns scores in input order. */
export function scoreCohort(cohort: ActivityStats[]): number[] {
  const perUser = cohort.map(signals);
  const columns = Object.fromEntries(SIGNALS.map((s) => [s, perUser.map((u) => u[s])])) as Record<Signal, number[]>;
  const rw = relativeWeight(cohort.length);
  return perUser.map((values) => {
    if (SIGNALS.every((s) => values[s] === 0)) return 0;
    let total = 0;
    for (const s of SIGNALS) {
      total += SCORE_WEIGHTS[s] * ((1 - rw) * absoluteProgress(values[s], TARGETS[s]) + rw * percentile(values[s], columns[s]));
    }
    return Math.round(1000 * total);
  });
}

// ── Tiers ────────────────────────────────────────────────────────────────

export const TIERS = ["bronze", "silver", "gold", "platinum", "diamond", "legend"] as const;
export type Tier = (typeof TIERS)[number];

/** Minimum score for each tier: fixed thresholds, not percentiles. */
export const TIER_THRESHOLDS: Record<Tier, number> = {
  bronze: 0,
  silver: 200,
  gold: 400,
  platinum: 600,
  diamond: 750,
  legend: 900,
};

export function tierForScore(score: number): Tier {
  let tier: Tier = "bronze";
  for (const t of TIERS) if (score >= TIER_THRESHOLDS[t]) tier = t;
  return tier;
}

// ── XP and levels ────────────────────────────────────────────────────────

/** XP comes from lifetime totals, so it only ever goes up, even when rank falls. */
export const XP_PER = { commit: 10, pr: 40, review: 15 } as const;

export function xpFromTotals(t: Pick<ActivityStats, "commits" | "prs" | "reviews">): number {
  return finite(t.commits) * XP_PER.commit + finite(t.prs) * XP_PER.pr + finite(t.reviews) * XP_PER.review;
}

const LEVEL_BASE = 100;
const LEVEL_EXPONENT = 1.5;

/** Total XP needed to reach `level` (level 1 needs 0). */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.ceil(LEVEL_BASE * (level - 1) ** LEVEL_EXPONENT);
}

export function levelFromXp(xp: number): number {
  const safe = finite(xp);
  let level = Math.floor((safe / LEVEL_BASE) ** (1 / LEVEL_EXPONENT)) + 1;
  // Guard against floating-point drift at exact boundaries.
  while (xpForLevel(level + 1) <= safe) level++;
  while (level > 1 && xpForLevel(level) > safe) level--;
  return level;
}

// ── Ranking ──────────────────────────────────────────────────────────────

/** Simple activity total, used as the first tie-break. */
export function legacyScore(s: Pick<ActivityStats, "streak" | "commits" | "prs">): number {
  return finite(s.streak) * 5 + finite(s.commits) + finite(s.prs) * 3;
}

export interface Scored {
  score: number;
  tier: Tier;
  xp: number;
  level: number;
  rank: number;
}

/**
 * Scores and ranks a whole board: score desc, then legacy score desc, then
 * login asc. Returns new objects in rank order.
 */
export function rankCohort<T extends ActivityStats & { login: string }>(entries: T[]): (T & Scored)[] {
  const scores = scoreCohort(entries);
  return entries
    .map((e, i) => {
      const xp = xpFromTotals(e);
      return { e, score: scores[i], legacy: legacyScore(e), xp };
    })
    .sort((a, b) => b.score - a.score || b.legacy - a.legacy || a.e.login.localeCompare(b.e.login))
    .map(({ e, score, xp }, i) => ({ ...e, score, tier: tierForScore(score), xp, level: levelFromXp(xp), rank: i + 1 }));
}

// ── Streaks and profile-README commits ───────────────────────────────────

const DAY_MS = 86_400_000;

/**
 * Length of the latest run of consecutive active days, if it ends today or
 * yesterday (UTC); otherwise 0. `days` are YYYY-MM-DD strings.
 */
export function currentStreak(days: string[], now: Date = new Date()): number {
  const sorted = [...new Set(days)].sort();
  if (sorted.length === 0) return 0;
  const today = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10);
  const last = sorted[sorted.length - 1];
  if (last !== today && last !== yesterday) return 0;
  let run = 1;
  for (let i = sorted.length - 1; i > 0; i--) {
    const gap = Date.parse(`${sorted[i]}T00:00:00Z`) - Date.parse(`${sorted[i - 1]}T00:00:00Z`);
    if (gap !== DAY_MS) break;
    run++;
  }
  return run;
}

export interface RepoCommitContributions {
  repository: { nameWithOwner: string };
  contributions: { nodes: { occurredAt: string; commitCount: number }[] };
}

/** Commits to the user's profile-README repo (`login/login`) per day. */
export function profileReadmeCommits(login: string, repos: RepoCommitContributions[] | undefined): Map<string, number> {
  const byDay = new Map<string, number>();
  const readme = `${login}/${login}`.toLowerCase();
  const entry = repos?.find((r) => r.repository.nameWithOwner.toLowerCase() === readme);
  for (const node of entry?.contributions.nodes ?? []) {
    const day = node.occurredAt.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + node.commitCount);
  }
  return byDay;
}

/**
 * "Your GitBuddy" (T-055): the ranked developer whose year looks most like
 * yours. Compares six measures on a log scale (so 1,000 vs 1,100 counts less
 * than 10 vs 110) and turns the distance into a 0–100 % match. Pure.
 */
import type { RankedEntry } from "./leaderboard.js";

export interface MatchInput {
  login: string;
  contributions: number;
  prs: number;
  reviews: number;
  longestStreak: number;
  /** Active days this year; compared to the board's active weeks (×7). */
  activeDays: number;
  repos: number;
}

export interface WrapMatch {
  login: string;
  name: string | null;
  avatarUrl: string;
  league: RankedEntry["league"];
  rank: number;
  total: number;
  similarity: number;
  stats: { contributions: number; prs: number; reviews: number; longestStreak: number };
}

const vec = (m: { contributions: number; prs: number; reviews: number; longestStreak: number; activeDays: number; repos: number }) => [
  Math.log1p(m.contributions),
  Math.log1p(m.prs),
  Math.log1p(m.reviews),
  Math.log1p(m.longestStreak),
  Math.log1p(m.activeDays),
  Math.log1p(m.repos),
];

export function nearestMatch(board: RankedEntry[], me: MatchInput): WrapMatch | null {
  const mine = vec(me);
  let best: { e: RankedEntry; d: number } | null = null;
  for (const e of board) {
    if (e.login === me.login.toLowerCase()) continue;
    const v = vec({ ...e, activeDays: e.activeWeeks * 7 });
    const d = Math.sqrt(v.reduce((a, x, i) => a + (x - mine[i]) ** 2, 0) / v.length);
    if (!best || d < best.d) best = { e, d };
  }
  if (!best) return null;
  const { e, d } = best;
  return {
    login: e.displayLogin,
    name: e.name,
    avatarUrl: e.avatarUrl,
    league: e.league,
    rank: e.rank,
    total: board.length,
    similarity: Math.max(1, Math.min(99, Math.round(100 * Math.exp(-d)))),
    stats: { contributions: e.contributions, prs: e.prs, reviews: e.reviews, longestStreak: e.longestStreak },
  };
}

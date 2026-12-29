/**
 * Live leaderboard: rules shared by the Vercel function (api/leaderboard.ts)
 * and the tests. No framework, no I/O of its own: storage comes in through
 * `Store` and GitHub through `ProfileFetcher`, so both can be swapped.
 *
 * Rules (D-017):
 *  - Anyone can read the board. Checking a rank needs GitHub sign-in; the API
 *    passes the signed-in login here, so users can only rank themselves.
 *  - Each GitHub username can be checked at most 3 times per 24 h. Only checks
 *    that GitHub confirms count, so failures and other people's requests don't.
 *  - An IP that sends more than 10 checks in 10 minutes or 30 in 24 h is
 *    treated as spam and blocked for 24 h. Blocked IPs can still read the board.
 *  - Only personal accounts join the board.
 *  - Pulse score, league, level, badges and rank are computed in src/server/scoring.ts (
 *    D-018). Scores are partly relative to everyone on the board, so they are
 *    computed when the board is read, from the raw activity stored per user.
 */
import type { CardPrefs } from "./cardPrefs.js";
import {
  pulseForPeriod,
  rankEntries,
  type ActivityStats,
  type League,
  type Period,
  type PeriodActivity,
  type Scored,
} from "./scoring.js";

const DAY_MS = 86_400_000;

/** Maximum age of `lastCheckedAt` for an entry to appear on a shorter board (D-029). */
export const PERIOD_MAX_AGE_MS: Record<"week" | "month", number> = {
  week: 7 * DAY_MS,
  month: 30 * DAY_MS,
};

// GitHub logins: 1–39 letters, digits or single hyphens, not starting or ending with a hyphen.
// Kept here (not imported from src/lib) so the Vercel function's import graph stays small:
// it runs as native ES modules, where every relative import needs its .js extension.
const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

function normalizeUsername(input: string): string | null {
  const value = input.trim().replace(/^@/, "");
  return USERNAME_RE.test(value) ? value : null;
}

export const LIMITS = {
  perUserChecks: 3,
  perUserWindowSec: 24 * 60 * 60,
  ipBurst: { max: 10, windowSec: 10 * 60 },
  ipDaily: { max: 30, windowSec: 24 * 60 * 60 },
  blockSec: 24 * 60 * 60,
} as const;

export interface EntryInput extends ActivityStats {
  login: string; // lower-case
  displayLogin: string;
  name: string | null;
  avatarUrl: string;
  week?: PeriodActivity | null;
  month?: PeriodActivity | null;
  weekScore?: number | null;
  monthScore?: number | null;
}

export interface Entry extends EntryInput {
  checks: number;
  firstCheckedAt: string;
  lastCheckedAt: string;
}

export type RankedEntry = Entry & Scored;

export interface Store {
  /** Count one hit in a fixed window; returns the hits in the current window (including this one). */
  hit(key: string, windowSec: number): Promise<number>;
  /** When the IP's block ends, or null if it isn't blocked. */
  blockedUntil(ipHash: string): Promise<Date | null>;
  block(ipHash: string, until: Date, reason: string): Promise<void>;
  /** Insert or refresh an entry (refresh increments `checks`, keeps `firstCheckedAt`). */
  upsert(entry: EntryInput): Promise<void>;
  /** Every entry. Scores are relative to the whole board, so ranking needs them all. */
  all(): Promise<Entry[]>;
  /** Drop expired counters and blocks. Optional housekeeping. */
  cleanup?(): Promise<void>;
  /** The user's card customization (D-028), or null when they never changed it. */
  getCardPrefs(login: string): Promise<CardPrefs | null>;
  /** Save it; only for someone on the board. */
  setCardPrefs(login: string, prefs: CardPrefs): Promise<void>;
}

export interface FetchedProfile extends ActivityStats {
  login: string;
  name: string | null;
  avatarUrl: string;
  week?: PeriodActivity | null;
  month?: PeriodActivity | null;
}

/** Fetches a user's activity; throws `LeaderboardError` on known failures. */
export type ProfileFetcher = (login: string) => Promise<FetchedProfile>;

export type ErrorCode = "invalid_username" | "not_found" | "user_limit" | "ip_blocked" | "github_unavailable" | "sign_in_required" | "token_mismatch";

export class LeaderboardError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly retryAfterSec?: number,
  ) {
    super(message);
    this.name = "LeaderboardError";
  }
}

export interface CheckResult {
  entry: RankedEntry;
  total: number;
  /** Rank before this check, or null for a first-time entry. */
  previousRank: number | null;
  checksLeft: number;
}

function retryText(sec: number): string {
  const h = Math.ceil(sec / 3600);
  return h <= 1 ? "in about an hour" : `in about ${h} hours`;
}

/**
 * Checks (and records) a user's rank. Order matters: blocks and IP limits run
 * before any GitHub call, so spam never costs API quota.
 */
export async function checkRank(
  store: Store,
  input: { username: string; ipHash: string; now?: Date },
  fetchProfile: ProfileFetcher,
): Promise<CheckResult> {
  const now = input.now ?? new Date();

  const until = await store.blockedUntil(input.ipHash);
  if (until && until > now) {
    const sec = Math.ceil((until.getTime() - now.getTime()) / 1000);
    throw new LeaderboardError(429, "ip_blocked", `Too many checks from your network. Try again ${retryText(sec)}.`, sec);
  }

  const burst = await store.hit(`ip:10m:${input.ipHash}`, LIMITS.ipBurst.windowSec);
  const daily = await store.hit(`ip:24h:${input.ipHash}`, LIMITS.ipDaily.windowSec);
  if (burst > LIMITS.ipBurst.max || daily > LIMITS.ipDaily.max) {
    const reason = burst > LIMITS.ipBurst.max ? `burst: ${burst} checks in 10 min` : `daily: ${daily} checks in 24 h`;
    await store.block(input.ipHash, new Date(now.getTime() + LIMITS.blockSec * 1000), reason);
    throw new LeaderboardError(429, "ip_blocked", "Too many checks from your network. You're blocked for 24 hours.", LIMITS.blockSec);
  }

  const login = normalizeUsername(input.username);
  if (!login) {
    throw new LeaderboardError(400, "invalid_username", "That doesn't look like a GitHub username.");
  }
  const key = login.toLowerCase();

  // Count against the account only after `fetchProfile` has succeeded, which in
  // production proves the caller's token belongs to it. Counting earlier would let
  // anyone use up someone else's checks. The IP limits above still bound spam.
  const profile = await fetchProfile(login);
  const userHits = await store.hit(`user:${key}`, LIMITS.perUserWindowSec);
  if (userHits > LIMITS.perUserChecks) {
    throw new LeaderboardError(
      429,
      "user_limit",
      `@${login} was already checked ${LIMITS.perUserChecks} times today. Try again tomorrow.`,
      LIMITS.perUserWindowSec,
    );
  }

  const id = profile.login.toLowerCase();

  const before = rankAll(await store.all()).find((e) => e.login === id);
  const week = profile.week ?? null;
  const month = profile.month ?? null;
  await store.upsert({
    login: id,
    displayLogin: profile.login,
    name: profile.name,
    avatarUrl: profile.avatarUrl,
    activeWeeks: profile.activeWeeks,
    currentStreak: profile.currentStreak,
    longestStreak: profile.longestStreak,
    contributions: profile.contributions,
    commits: profile.commits,
    prs: profile.prs,
    reviews: profile.reviews,
    repos: profile.repos,
    week,
    month,
    weekScore: week ? pulseForPeriod(week, "week") : null,
    monthScore: month ? pulseForPeriod(month, "month") : null,
  });
  const ranked = rankAll(await store.all());
  const entry = ranked.find((e) => e.login === id);
  if (!entry) throw new Error("Entry missing after upsert");
  if (store.cleanup && Math.random() < 0.05) await store.cleanup().catch(() => {});
  return {
    entry,
    total: ranked.length,
    previousRank: before?.rank ?? null,
    checksLeft: Math.max(0, LIMITS.perUserChecks - userHits),
  };
}

/** Scores and ranks every eligible entry for `period` (score, then tie-breaks). */
export function rankAll(entries: Entry[], period: Period = "year", now: Date = new Date()): RankedEntry[] {
  if (period === "year") return rankEntries(entries, "year");
  const maxAge = PERIOD_MAX_AGE_MS[period];
  const nowMs = now.getTime();
  const eligible = entries.filter((e) => {
    const stats = period === "week" ? e.week : e.month;
    if (!stats) return false;
    const checkedMs = Date.parse(e.lastCheckedAt);
    return Number.isFinite(checkedMs) && nowMs - checkedMs <= maxAge;
  });
  return rankEntries(eligible, period);
}

/**
 * Public view of the board; with `user`, also that user's entry (null if not ranked).
 * With `league`, `top` holds only that league. Ranks, `total` and `me` stay those of the whole board.
 */
export async function readBoard(
  store: Store,
  limit: number,
  user?: string,
  league?: League,
  period: Period = "year",
  now: Date = new Date(),
): Promise<{ top: RankedEntry[]; total: number; me?: RankedEntry | null }> {
  const n = Math.min(50, Math.max(1, Math.floor(limit) || 10));
  const ranked = rankAll(await store.all(), period, now);
  const shown = league ? ranked.filter((e) => e.league === league) : ranked;
  const board: { top: RankedEntry[]; total: number; me?: RankedEntry | null } = { top: shown.slice(0, n), total: ranked.length };
  if (user) board.me = ranked.find((e) => e.login === user.toLowerCase()) ?? null;
  return board;
}

/** One user's place on the board (for the README card), or null if they haven't checked their rank. */
export async function readEntry(store: Store, login: string): Promise<{ entry: RankedEntry; total: number } | null> {
  const ranked = rankAll(await store.all());
  const entry = ranked.find((e) => e.login === login.toLowerCase());
  return entry ? { entry, total: ranked.length } : null;
}

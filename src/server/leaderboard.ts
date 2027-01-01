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
import { rankEntries, tierStates, type ActivityStats, type Badge, type BadgeId, type BadgeTier, type League, type Scored } from "./scoring.js";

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

const BOARD_TTL_MS = 5_000;

interface BoardCache {
  ranked: RankedEntry[] | null;
  expiresAt: number;
  version: number;
  inflight: Promise<RankedEntry[]> | null;
}

const boardCaches = new WeakMap<Store, BoardCache>();

function getCache(store: Store): BoardCache {
  let cache = boardCaches.get(store);
  if (!cache) {
    cache = { ranked: null, expiresAt: 0, version: 0, inflight: null };
    boardCaches.set(store, cache);
  }
  return cache;
}

function cloneEntry<T extends RankedEntry>(entry: T): T {
  return { ...entry, badges: entry.badges.map((b) => ({ ...b })) };
}

function invalidateBoard(store: Store): void {
  const cache = boardCaches.get(store);
  if (!cache) return;
  cache.version += 1;
  cache.ranked = null;
  cache.expiresAt = 0;
  cache.inflight = null;
}

async function getRankedBoard(store: Store, joinInflight = true): Promise<RankedEntry[]> {
  const cache = getCache(store);
  if (cache.ranked && cache.expiresAt > Date.now()) {
    return cache.ranked;
  }
  if (joinInflight && cache.inflight) {
    return cache.inflight;
  }

  const version = cache.version;
  const load = (async () => {
    try {
      const ranked = rankAll(await store.all());
      // Skip writing if an upsert invalidated the cache while this read was in flight.
      if (cache.version === version) {
        cache.ranked = ranked;
        cache.expiresAt = Date.now() + BOARD_TTL_MS;
      }
      return ranked;
    } finally {
      if (cache.version === version && joinInflight) cache.inflight = null;
    }
  })();

  if (joinInflight) cache.inflight = load;
  return load;
}

export interface EntryInput extends ActivityStats {
  login: string; // lower-case
  displayLogin: string;
  name: string | null;
  avatarUrl: string;
}

export interface Entry extends EntryInput {
  checks: number;
  firstCheckedAt: string;
  lastCheckedAt: string;
}

export interface RankSnapshot {
  day: string;
  login: string;
  rank: number;
  score: number;
}

export interface RankSnapshotInput {
  login: string;
  rank: number;
  score: number;
}

export type RankedEntry = Entry & Scored;

/** A badge tier a user has earned (D-029). `earnedAt` is null when they had it before history was kept. */
export interface BadgeAward {
  id: BadgeId;
  tier: BadgeTier;
  earnedAt: string | null;
}

export type RankedEntryWithMovement = RankedEntry & { movement: number | null };

/** Adds movement relative to one common earlier snapshot of the board. */
export function withRankMovement(entries: readonly RankedEntry[], previous: readonly RankSnapshot[]): RankedEntryWithMovement[] {
  const previousRanks = new Map(previous.map((snapshot) => [snapshot.login.toLowerCase(), snapshot.rank]));
  return entries.map((entry) => {
    const previousRank = previousRanks.get(entry.login.toLowerCase());
    return { ...entry, movement: previousRank === undefined ? null : previousRank - entry.rank };
  });
}

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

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
  awards(login: string): Promise<BadgeAward[]>;
  /** Save tiers; one that is already saved keeps its first date. */
  addAwards(login: string, awards: BadgeAward[]): Promise<void>;
  /** Save the ranked board for one UTC day; repeated writes for the same day are safe. */
  saveRankSnapshots(day: string, entries: readonly RankSnapshotInput[]): Promise<void>;
  /** Return all entries from the latest snapshot strictly before the given UTC day. */
  previousRankSnapshots(beforeDay: string): Promise<RankSnapshot[]>;
  /** Delete snapshots strictly older than the given UTC day. */
  deleteRankSnapshotsBefore(day: string): Promise<void>;
}

export interface FetchedProfile extends ActivityStats {
  login: string;
  name: string | null;
  avatarUrl: string;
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

export interface Board {
  top: RankedEntryWithMovement[];
  total: number;
  /** The requested user's entry, when `user` was passed (null: not ranked). */
  me?: RankedEntryWithMovement | null;
  awards?: BadgeAward[] | null;
}

export interface CheckResult {
  entry: RankedEntry;
  total: number;
  /** Rank before this check, or null for a first-time entry. */
  previousRank: number | null;
  checksLeft: number;
  /** Badges first earned since the last check, highest tier of each. */
  newBadges: Badge[];
  /** Null when the history is unavailable. */
  awards: BadgeAward[] | null;
}

function retryText(sec: number): string {
  const h = Math.ceil(sec / 3600);
  return h <= 1 ? "in about an hour" : `in about ${h} hours`;
}

type Tier = Pick<BadgeAward, "id" | "tier">;

const earnedTiers = (e: RankedEntry): Tier[] =>
  tierStates({ stats: e, rank: e.rank, joinOrder: e.joinOrder }).flatMap(({ family, tiers }) =>
    tiers.filter((t) => t.earned).map((t) => ({ id: family.id, tier: t.tier })),
  );

const includesTier = (list: Tier[], t: Tier) => list.some((x) => x.id === t.id && x.tier === t.tier);

async function recordAwards(
  store: Store,
  before: RankedEntry | undefined,
  entry: RankedEntry,
  now: Date,
): Promise<Pick<CheckResult, "newBadges" | "awards">> {
  const saved = await store.awards(entry.login);
  // Without a history, nobody knows when the tiers held until now were earned: save them undated.
  const undated = saved.length ? [] : earnedTiers(before ?? entry).map((t) => ({ ...t, earnedAt: null }));
  const known = [...saved, ...undated];
  const fresh = earnedTiers(entry)
    .filter((t) => !includesTier(known, t))
    .map((t) => ({ ...t, earnedAt: now.toISOString() }));
  if (undated.length + fresh.length) await store.addAwards(entry.login, [...undated, ...fresh]);
  return { newBadges: entry.badges.filter((b) => includesTier(fresh, b)), awards: [...known, ...fresh] };
}

function historyUnavailable(err: unknown): null {
  console.error("Badge history is unavailable:", err);
  return null;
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

  const before = (await getRankedBoard(store, false)).find((e) => e.login === id);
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
  });
  invalidateBoard(store);
  const ranked = await getRankedBoard(store);
  const entry = ranked.find((e) => e.login === id);
  if (!entry) throw new Error("Entry missing after upsert");
  const history = await recordAwards(store, before, cloneEntry(entry), now).catch(historyUnavailable);
  if (store.cleanup && Math.random() < 0.05) await store.cleanup().catch(() => {});
  return {
    entry: cloneEntry(entry),
    total: ranked.length,
    previousRank: before?.rank ?? null,
    checksLeft: Math.max(0, LIMITS.perUserChecks - userHits),
    newBadges: history?.newBadges ?? [],
    awards: history?.awards ?? null,
  };
}

/** Scores and ranks every entry (score, then tie-breaks). */
export function rankAll(entries: Entry[]): RankedEntry[] {
  return rankEntries(entries);
}

/**
 * Public view of the board; with `user`, also that user's entry (null if not ranked).
 * With `league`, `top` holds only that league. Ranks, `total` and `me` stay those of the whole board.
 */
export async function readBoard(store: Store, limit: number, user?: string, league?: League, today = utcDay()): Promise<Board> {
  const n = Math.min(50, Math.max(1, Math.floor(limit) || 10));
  const login = user?.toLowerCase();
  const [baseRanked, previous, awards] = await Promise.all([
    getRankedBoard(store),
    store.previousRankSnapshots(today),
    login ? store.awards(login).catch(historyUnavailable) : undefined,
  ]);
  const ranked = withRankMovement(baseRanked, previous);
  const shown = league ? ranked.filter((e) => e.league === league) : ranked;
  const board: Board = {
    top: shown.slice(0, n).map(cloneEntry),
    total: ranked.length,
  };
  if (login) {
    const me = ranked.find((e) => e.login === login);
    board.me = me ? cloneEntry(me) : null;
    board.awards = awards;
  }
  return board;
}

/** One user's place on the board (for the README card), or null if they haven't checked their rank. */
export async function readEntry(store: Store, login: string): Promise<{ entry: RankedEntry; total: number } | null> {
  const ranked = await getRankedBoard(store);
  const entry = ranked.find((e) => e.login === login.toLowerCase());
  return entry ? { entry: cloneEntry(entry), total: ranked.length } : null;
}

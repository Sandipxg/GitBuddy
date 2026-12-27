/**
 * GitBuddy Pulse: the leaderboard's score, leagues, levels and badges (D-018).
 * Pure functions, no I/O.
 *
 * Everything is measured over the last 12 months, so the board rewards people
 * who are contributing now.
 *
 * Pulse (0–100) adds up six parts. Each earns points on a saturating curve,
 * value / (value + half), where `half` is the value that earns half of that
 * part's points: the first PRs count a lot, the hundredth barely moves it,
 * and no single number can be farmed to the top. Pulse is absolute: it never
 * depends on who else is on the board.
 */

export interface ActivityStats {
  /** Weeks (of the last 52) with at least one contribution. */
  activeWeeks: number;
  /** Consecutive days with contributions up to today (or up to yesterday, if today has none yet). */
  currentStreak: number;
  /** Longest run of consecutive contribution days in the last 12 months. */
  longestStreak: number;
  /** Totals over the last 12 months. */
  contributions: number;
  commits: number;
  prs: number;
  reviews: number;
  repos: number;
}

interface Part {
  label: string;
  points: number;
  half: number;
  value: (s: ActivityStats) => number;
}

/** The six parts of Pulse. Points add up to 100. */
export const PULSE_PARTS: Part[] = [
  { label: "Regularity", points: 25, half: 10, value: (s) => s.activeWeeks },
  { label: "Pull requests", points: 25, half: 25, value: (s) => s.prs },
  { label: "Commits", points: 20, half: 300, value: (s) => s.commits },
  { label: "Reviews", points: 10, half: 15, value: (s) => s.reviews },
  { label: "Repositories", points: 10, half: 8, value: (s) => s.repos },
  { label: "Streak", points: 10, half: 14, value: (s) => s.longestStreak },
];

const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Share of a part's points earned by `value`, in [0, 1). */
export function saturate(value: number, half: number): number {
  const v = clean(value);
  return v / (v + half);
}

/** Pulse, 0–100, one decimal. */
export function pulse(stats: ActivityStats): number {
  const total = PULSE_PARTS.reduce((sum, p) => sum + p.points * saturate(p.value(stats), p.half), 0);
  return Math.round(total * 10) / 10;
}

// ── Leagues ──────────────────────────────────────────────────────────────

export const LEAGUES = ["spark", "flame", "blaze", "comet", "nova", "supernova"] as const;
export type League = (typeof LEAGUES)[number];

/** The league with this name, whatever its case, or null. */
export function parseLeague(value: string | null | undefined): League | null {
  const name = (value ?? "").trim().toLowerCase();
  return LEAGUES.find((l) => l === name) ?? null;
}

/** Minimum Pulse for each league. */
export const LEAGUE_MIN: Record<League, number> = {
  spark: 0,
  flame: 15,
  blaze: 30,
  comet: 50,
  nova: 65,
  supernova: 80,
};

export function leagueFor(score: number): League {
  let league: League = "spark";
  for (const l of LEAGUES) if (score >= LEAGUE_MIN[l]) league = l;
  return league;
}

// ── Level ────────────────────────────────────────────────────────────────

/** Level grows with the square root of the year's contributions: 0 → 1, 10 → 2, 40 → 3, 90 → 4, 1,000 → 11. */
export function levelFor(contributions: number): number {
  return Math.floor(Math.sqrt(clean(contributions) / 10)) + 1;
}

// ── Badges ───────────────────────────────────────────────────────────────

export type BadgeId =
  | "podium"
  | "top10"
  | "first-pr"
  | "pr-pro"
  | "reviewer"
  | "commit-machine"
  | "on-fire"
  | "marathon"
  | "every-week"
  | "explorer"
  | "centurion";

export interface Badge {
  id: BadgeId;
  label: string;
  description: string;
}

interface BadgeRule extends Badge {
  earned: (s: ActivityStats, rank: number | null) => boolean;
}

/** In display order: rank badges first, then the rarest. */
export const BADGE_RULES: BadgeRule[] = [
  { id: "podium", label: "Podium", description: "Top 3 on the GitBuddy board", earned: (_, r) => r !== null && r <= 3 },
  { id: "top10", label: "Top 10", description: "Top 10 on the GitBuddy board", earned: (_, r) => r !== null && r > 3 && r <= 10 },
  { id: "marathon", label: "Marathon", description: "A 30-day contribution streak", earned: (s) => s.longestStreak >= 30 },
  { id: "every-week", label: "Every Week", description: "Active in 48 of the last 52 weeks", earned: (s) => s.activeWeeks >= 48 },
  { id: "commit-machine", label: "Commit Machine", description: "1,000 commits in a year", earned: (s) => s.commits >= 1000 },
  { id: "pr-pro", label: "PR Pro", description: "50 pull requests in a year", earned: (s) => s.prs >= 50 },
  { id: "reviewer", label: "Reviewer", description: "25 code reviews in a year", earned: (s) => s.reviews >= 25 },
  { id: "explorer", label: "Explorer", description: "Committed to 10+ repositories in a year", earned: (s) => s.repos >= 10 },
  { id: "centurion", label: "Centurion", description: "100 contributions in a year", earned: (s) => s.contributions >= 100 },
  { id: "on-fire", label: "On Fire", description: "A streak of 7+ days going right now", earned: (s) => s.currentStreak >= 7 },
  { id: "first-pr", label: "First PR", description: "Opened a pull request this year", earned: (s) => s.prs >= 1 },
];

export function badgesFor(stats: ActivityStats, rank: number | null): Badge[] {
  return BADGE_RULES.filter((b) => b.earned(stats, rank)).map(({ id, label, description }) => ({ id, label, description }));
}

// ── Ranking ──────────────────────────────────────────────────────────────

export interface Scored {
  score: number;
  league: League;
  level: number;
  rank: number;
  badges: Badge[];
}

/**
 * Ranks a board: Pulse desc, then contributions desc, then whoever joined
 * first, then login. Returns new objects in rank order.
 */
export function rankEntries<T extends ActivityStats & { login: string; firstCheckedAt: string }>(entries: T[]): (T & Scored)[] {
  return entries
    .map((e) => ({ ...e, score: pulse(e) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.contributions - a.contributions ||
        a.firstCheckedAt.localeCompare(b.firstCheckedAt) ||
        a.login.localeCompare(b.login),
    )
    .map((e, i) => ({ ...e, league: leagueFor(e.score), level: levelFor(e.contributions), rank: i + 1, badges: badgesFor(e, i + 1) }));
}

// ── Contribution calendar ────────────────────────────────────────────────

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  count: number;
}

const DAY = 86_400_000;
const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);

/** Longest run of consecutive days with count > 0. */
export function longestStreak(days: CalendarDay[]): number {
  const active = [...new Set(days.filter((d) => d.count > 0).map((d) => dayNumber(d.date)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < active.length; i++) {
    run = i > 0 && active[i] - active[i - 1] === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/**
 * Days in a row with contributions, counting back from today (UTC). A quiet
 * today doesn't break the streak until the day is over, so counting starts
 * from yesterday in that case.
 */
export function currentStreak(days: CalendarDay[], now: Date = new Date()): number {
  const active = new Set(days.filter((d) => d.count > 0).map((d) => dayNumber(d.date)));
  let day = dayNumber(now.toISOString().slice(0, 10));
  if (!active.has(day)) day -= 1;
  let streak = 0;
  while (active.has(day)) {
    streak++;
    day--;
  }
  return streak;
}

// ── Display ──────────────────────────────────────────────────────────────

export const LEAGUE_LABELS: Record<League, string> = {
  spark: "Spark",
  flame: "Flame",
  blaze: "Blaze",
  comet: "Comet",
  nova: "Nova",
  supernova: "Supernova",
};

export const LEAGUE_COLORS: Record<League, string> = {
  spark: "#94a3b8",
  flame: "#f97316",
  blaze: "#ef4444",
  comet: "#22b8cf",
  nova: "#a855f7",
  supernova: "#eab308",
};

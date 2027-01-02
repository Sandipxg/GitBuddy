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

export const PERIODS = ["week", "month", "year"] as const;
export type Period = (typeof PERIODS)[number];

export function isPeriod(value: string): value is Period {
  return value === "week" || value === "month" || value === "year";
}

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

/** Raw activity snapshot for a shorter board window (last 7 or 30 days). */
export interface PeriodActivity {
  /** Days in the window with at least one contribution. */
  activeDays: number;
  /** Longest run of consecutive contribution days within the window. */
  longestStreak: number;
  contributions: number;
  commits: number;
  prs: number;
  reviews: number;
  repos: number;
}

interface Part<T = ActivityStats> {
  label: string;
  points: number;
  half: number;
  value: (s: T) => number;
}

/** The six parts of yearly Pulse. Points add up to 100. */
export const PULSE_PARTS: Part<ActivityStats>[] = [
  { label: "Regularity", points: 25, half: 10, value: (s) => s.activeWeeks },
  { label: "Pull requests", points: 25, half: 25, value: (s) => s.prs },
  { label: "Commits", points: 20, half: 300, value: (s) => s.commits },
  { label: "Reviews", points: 10, half: 15, value: (s) => s.reviews },
  { label: "Repositories", points: 10, half: 8, value: (s) => s.repos },
  { label: "Streak", points: 10, half: 14, value: (s) => s.longestStreak },
];

/** Period-specific Pulse parts (D-020). Every period sums to 100. */
export const PULSE_PARTS_BY_PERIOD: {
  year: Part<ActivityStats>[];
  month: Part<PeriodActivity>[];
  week: Part<PeriodActivity>[];
} = {
  year: PULSE_PARTS,
  month: [
    { label: "Regularity", points: 25, half: 8, value: (s) => s.activeDays },
    { label: "Pull requests", points: 25, half: 3, value: (s) => s.prs },
    { label: "Commits", points: 20, half: 30, value: (s) => s.commits },
    { label: "Reviews", points: 10, half: 2, value: (s) => s.reviews },
    { label: "Repositories", points: 10, half: 3, value: (s) => s.repos },
    { label: "Streak", points: 10, half: 5, value: (s) => s.longestStreak },
  ],
  week: [
    { label: "Regularity", points: 25, half: 3, value: (s) => s.activeDays },
    { label: "Pull requests", points: 25, half: 1, value: (s) => s.prs },
    { label: "Commits", points: 20, half: 10, value: (s) => s.commits },
    { label: "Reviews", points: 10, half: 1, value: (s) => s.reviews },
    { label: "Repositories", points: 10, half: 2, value: (s) => s.repos },
    { label: "Streak", points: 10, half: 3, value: (s) => s.longestStreak },
  ],
};

const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Share of a part's points earned by `value`, in [0, 1). */
export function saturate(value: number, half: number): number {
  const v = clean(value);
  return v / (v + half);
}

function sumPulse<T>(stats: T, parts: Part<T>[]): number {
  const total = parts.reduce((sum, p) => sum + p.points * saturate(p.value(stats), p.half), 0);
  return Math.round(total * 10) / 10;
}

/** Yearly Pulse, 0–100, one decimal. */
export function pulse(stats: ActivityStats): number {
  return sumPulse(stats, PULSE_PARTS);
}

/** Period Pulse (week or month), 0–100, one decimal. */
export function pulseForPeriod(stats: PeriodActivity, period: "week" | "month"): number {
  return sumPulse(stats, PULSE_PARTS_BY_PERIOD[period]);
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

// ── Levels and titles ────────────────────────────────────────────────────

/** Contributions (last 12 months) needed to reach `level`: the inverse of levelFor. */
export function contributionsForLevel(level: number): number {
  return 10 * Math.max(0, level - 1) ** 2;
}

/** Titles by the first level that earns them. */
export const LEVEL_TITLES: readonly { from: number; title: string }[] = [
  { from: 1, title: "Newcomer" },
  { from: 2, title: "Apprentice" },
  { from: 4, title: "Contributor" },
  { from: 7, title: "Builder" },
  { from: 11, title: "Veteran" },
  { from: 15, title: "Expert" },
  { from: 20, title: "Legend" },
];

export function titleFor(level: number): string {
  let title = LEVEL_TITLES[0].title;
  for (const t of LEVEL_TITLES) if (level >= t.from) title = t.title;
  return title;
}

// ── Badges ───────────────────────────────────────────────────────────────
//
// Ten badge families, each with up to four tiers (bronze, silver, gold, legendary).
// An entry shows the highest tier earned in each family.

export type BadgeId =
  | "rank"
  | "pull-requests"
  | "streak"
  | "regular"
  | "commits"
  | "reviews"
  | "repos"
  | "contributions"
  | "on-fire"
  | "founder";

export type BadgeTier = 1 | 2 | 3 | 4;
export const TIER_NAMES: Record<BadgeTier, string> = { 1: "Bronze", 2: "Silver", 3: "Gold", 4: "Legendary" };

export type BadgeIcon = "trophy" | "git-pull-request" | "flame" | "calendar-check" | "git-commit-horizontal" | "eye" | "folder-git-2" | "sprout" | "zap" | "rocket";

export interface Badge {
  id: BadgeId;
  tier: BadgeTier;
  /** Short name of the earned tier, e.g. "30-day streak". */
  label: string;
  /** What it took, in plain words. */
  description: string;
  icon: BadgeIcon;
}

/** What a badge is measured on. */
export interface BadgeContext {
  stats: ActivityStats;
  /** Board position (1 = top), or null when unranked. */
  rank: number | null;
  /** Position in the order people joined the board (1 = first), or null. */
  joinOrder: number | null;
}

export interface BadgeFamily {
  id: BadgeId;
  /** Family name, shown in the guide. */
  name: string;
  icon: BadgeIcon;
  /** How to earn it, in one sentence. */
  how: string;
  /** Thresholds from bronze to legendary. With one threshold the badge has a single (gold) tier. */
  thresholds: readonly number[];
  /** True when a smaller value is better (board positions). */
  lowerIsBetter?: boolean;
  /** Unit for progress text, e.g. "PRs". */
  unit: string;
  value: (c: BadgeContext) => number | null;
  /** Name of the tier with this threshold. */
  label: (threshold: number) => string;
}

const n = (x: number) => x.toLocaleString("en-US");

/** In display order. */
export const BADGE_FAMILIES: readonly BadgeFamily[] = [
  {
    id: "rank",
    name: "Top of the board",
    icon: "trophy",
    how: "Be in the top 25, top 10 or top 3 of the whole board, or number 1 for Legendary.",
    thresholds: [25, 10, 3, 1],
    lowerIsBetter: true,
    unit: "rank",
    value: (c) => c.rank,
    label: (t) => (t === 1 ? "Number 1" : t === 3 ? "Podium" : `Top ${t}`),
  },
  {
    id: "pull-requests",
    name: "Pull requests",
    icon: "git-pull-request",
    how: "Open pull requests on GitHub in the last 12 months.",
    thresholds: [1, 25, 100, 250],
    unit: "PRs",
    value: (c) => c.stats.prs,
    label: (t) => (t === 1 ? "First PR" : `${n(t)} PRs`),
  },
  {
    id: "streak",
    name: "Streak",
    icon: "flame",
    how: "Contribute every day, without a break, for a long run (best run in the last 12 months).",
    thresholds: [7, 30, 100, 200],
    unit: "days in a row",
    value: (c) => c.stats.longestStreak,
    label: (t) => `${t}-day streak`,
  },
  {
    id: "regular",
    name: "Regular",
    icon: "calendar-check",
    how: "Contribute at least once in many different weeks of the year.",
    thresholds: [13, 26, 48, 52],
    unit: "active weeks",
    value: (c) => c.stats.activeWeeks,
    label: (t) => (t === 52 ? "Every single week" : `${t} active weeks`),
  },
  {
    id: "commits",
    name: "Commits",
    icon: "git-commit-horizontal",
    how: "Make commits in the last 12 months (they show on your GitHub contribution graph).",
    thresholds: [100, 500, 2000, 5000],
    unit: "commits",
    value: (c) => c.stats.commits,
    label: (t) => `${n(t)} commits`,
  },
  {
    id: "reviews",
    name: "Reviewer",
    icon: "eye",
    how: "Review other people's pull requests.",
    thresholds: [1, 10, 50, 200],
    unit: "reviews",
    value: (c) => c.stats.reviews,
    label: (t) => (t === 1 ? "First review" : `${n(t)} reviews`),
  },
  {
    id: "repos",
    name: "Explorer",
    icon: "folder-git-2",
    how: "Contribute to many different repositories.",
    thresholds: [5, 15, 40, 100],
    unit: "repositories",
    value: (c) => c.stats.repos,
    label: (t) => `${t} repositories`,
  },
  {
    id: "contributions",
    name: "Contributions",
    icon: "sprout",
    how: "Everything on your contribution graph counts: commits, PRs, issues and reviews.",
    thresholds: [100, 500, 2000, 5000],
    unit: "contributions",
    value: (c) => c.stats.contributions,
    label: (t) => `${n(t)} contributions`,
  },
  {
    id: "on-fire",
    name: "On fire",
    icon: "zap",
    how: "Have a streak going right now: contribute today or yesterday, and every day before that.",
    thresholds: [3, 7, 30, 100],
    unit: "days running",
    value: (c) => c.stats.currentStreak,
    label: (t) => `On fire: ${t} days`,
  },
  {
    id: "founder",
    name: "Founding 100",
    icon: "rocket",
    how: "One of the first 100 developers to join the GitBuddy board. Can't be earned any more once 100 have joined.",
    thresholds: [100],
    lowerIsBetter: true,
    unit: "joined",
    value: (c) => c.joinOrder,
    label: () => "Founding 100",
  },
];

const RANK_BADGE_BOARD: Record<Period, string> = {
  week: "this week's board",
  month: "this month's board",
  year: "the GitBuddy board",
};

const meets = (f: BadgeFamily, v: number, t: number) => (f.lowerIsBetter ? v > 0 && v <= t : v >= t);

/** Tier of a family's threshold at `index` (single-threshold badges are gold). */
function tierAt(f: BadgeFamily, index: number): BadgeTier {
  return (f.thresholds.length === 1 ? 3 : index + 1) as BadgeTier;
}

export interface BadgeProgress {
  family: BadgeFamily;
  /** Highest tier earned, or null. */
  earned: Badge | null;
  value: number | null;
  /** Next threshold to reach, or null when maxed (or unreachable). */
  next: { tier: BadgeTier; threshold: number; label: string } | null;
  /** 0–1 towards `next` (1 when maxed). */
  progress: number;
}

function describe(f: BadgeFamily, t: number, period: Period = "year"): string {
  if (f.id === "rank") {
    const board = RANK_BADGE_BOARD[period];
    return t === 1 ? `Number 1 on ${board}` : `In the top ${t} of ${board}`;
  }
  if (f.id === "founder") return "One of the first 100 developers on the GitBuddy board";
  if (f.id === "on-fire") return `Contributing ${t}+ days in a row, right now`;
  if (f.id === "streak") return `Contributed ${t} days in a row (last 12 months)`;
  if (f.id === "regular") return t === 52 ? "Active in every single week of the last 12 months" : `Active in ${t} different weeks (last 12 months)`;
  return `${n(t)}+ ${f.unit} in the last 12 months`;
}

export function badgeProgress(c: BadgeContext, period: Period = "year"): BadgeProgress[] {
  return BADGE_FAMILIES.map((f) => {
    const value = f.value(c);
    let earned: Badge | null = null;
    let nextIndex = 0;
    for (const [i, t] of f.thresholds.entries()) {
      if (value !== null && meets(f, value, t)) {
        earned = { id: f.id, tier: tierAt(f, i), label: f.label(t), description: describe(f, t, period), icon: f.icon };
        nextIndex = i + 1;
      }
    }
    const nt = f.thresholds[nextIndex];
    // A founder spot can't be gained later; a rank threshold can.
    const next = nt === undefined || f.id === "founder" ? null : { tier: tierAt(f, nextIndex), threshold: nt, label: f.label(nt) };
    let progress = 1;
    if (next) {
      if (value === null) progress = 0;
      else if (f.lowerIsBetter) progress = Math.max(0, Math.min(1, next.threshold / value));
      else progress = Math.max(0, Math.min(1, value / next.threshold));
    }
    if (f.id === "founder" && !earned) progress = 0;
    return { family: f, earned, value, next, progress };
  });
}

export interface TierState {
  tier: BadgeTier;
  threshold: number;
  /** Name of this tier, e.g. "25 PRs". */
  label: string;
  earned: boolean;
  /** When it unlocks, in words: "Unlocks at 100 PRs (you have 17)". */
  unlock: string;
}

/** Every tier of every badge family, earned or not: one medal each on My Profile. */
export function tierStates(c: BadgeContext): { family: BadgeFamily; value: number | null; tiers: TierState[] }[] {
  return BADGE_FAMILIES.map((f) => {
    const value = f.value(c);
    const tiers = f.thresholds.map((t, i) => {
      const earned = value !== null && meets(f, value, t);
      let unlock: string;
      if (earned) unlock = describe(f, t);
      else if (f.id === "founder") unlock = "Only for the first 100 developers to join the board";
      else if (f.id === "rank") unlock = `Unlocks in the ${t === 1 ? "number 1 spot" : `top ${t}`}${value ? ` (you're #${n(value)})` : ""}`;
      else unlock = `Unlocks at ${f.label(t)}${f.label(t).includes(n(t)) ? "" : ` (${n(t)} ${f.unit})`} · you have ${n(value ?? 0)}`;
      return { tier: tierAt(f, i), threshold: t, label: f.label(t), earned, unlock };
    });
    return { family: f, value, tiers };
  });
}

/** Earned badges (the highest tier of each family), gold first, then family order. */
export function badgesFor(stats: ActivityStats, rank: number | null, joinOrder: number | null = null, period: Period = "year"): Badge[] {
  return badgeProgress({ stats, rank, joinOrder }, period)
    .map((p) => p.earned)
    .filter((b): b is Badge => b !== null)
    .sort((a, b) => b.tier - a.tier);
}

// ── Pulse breakdown ──────────────────────────────────────────────────────

export interface PulsePart {
  label: string;
  points: number;
  earned: number;
  value: number;
}

/** Points earned in each part of Pulse, one decimal. */
export function pulseBreakdown(stats: ActivityStats): PulsePart[] {
  return PULSE_PARTS.map((p) => ({
    label: p.label,
    points: p.points,
    value: clean(p.value(stats)),
    earned: Math.round(p.points * saturate(p.value(stats), p.half) * 10) / 10,
  }));
}

/** The next league up and the Pulse it needs, or null at the top. */
export function nextLeague(score: number): { league: League; min: number; gap: number } | null {
  const i = LEAGUES.indexOf(leagueFor(score));
  const league = LEAGUES[i + 1];
  if (!league) return null;
  return { league, min: LEAGUE_MIN[league], gap: Math.round((LEAGUE_MIN[league] - score) * 10) / 10 };
}

// ── Ranking ──────────────────────────────────────────────────────────────

export interface Scored {
  score: number;
  league: League;
  level: number;
  /** Title for the level, e.g. "Builder". */
  title: string;
  rank: number;
  /** Order in which this developer joined the board (1 = first). */
  joinOrder: number;
  badges: Badge[];
  /** Active days in the window for week/month boards (null on year). */
  activeDays?: number | null;
}

/**
 * Ranks a board: Pulse desc, then contributions desc, then whoever joined
 * first, then login. Returns new objects in rank order.
 *
 * For `week` and `month`, entries must already carry the period snapshot;
 * score, league, rank and displayed activity totals reflect the active period,
 * while `level` and milestone badges stay based on 12-month stats (D-020).
 */
export function rankEntries<
  T extends ActivityStats & {
    login: string;
    firstCheckedAt: string;
    week?: PeriodActivity | null;
    month?: PeriodActivity | null;
  },
>(entries: T[], period: Period = "year"): (T & Scored)[] {
  const joined = new Map(
    [...entries]
      .sort((a, b) => a.firstCheckedAt.localeCompare(b.firstCheckedAt) || a.login.localeCompare(b.login))
      .map((e, i) => [e.login, i + 1]),
  );

  if (period === "year") {
    return entries
      .map((e) => ({ ...e, score: pulse(e), activeDays: null }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.contributions - a.contributions ||
          a.firstCheckedAt.localeCompare(b.firstCheckedAt) ||
          a.login.localeCompare(b.login),
      )
      .map((e, i) => {
        const level = levelFor(e.contributions);
        const joinOrder = joined.get(e.login) ?? i + 1;
        return {
          ...e,
          league: leagueFor(e.score),
          level,
          title: titleFor(level),
          rank: i + 1,
          joinOrder,
          badges: badgesFor(e, i + 1, joinOrder, "year"),
        };
      });
  }

  return entries
    .flatMap((e) => {
      const p = period === "week" ? e.week : e.month;
      if (!p) return [];
      return [{ entry: e, periodStats: p, score: pulseForPeriod(p, period) }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.periodStats.contributions - a.periodStats.contributions ||
        a.entry.firstCheckedAt.localeCompare(b.entry.firstCheckedAt) ||
        a.entry.login.localeCompare(b.entry.login),
    )
    .map(({ entry, periodStats, score }, i) => {
      const level = levelFor(entry.contributions);
      const joinOrder = joined.get(entry.login) ?? i + 1;
      return {
        ...entry,
        longestStreak: periodStats.longestStreak,
        contributions: periodStats.contributions,
        commits: periodStats.commits,
        prs: periodStats.prs,
        reviews: periodStats.reviews,
        repos: periodStats.repos,
        activeDays: periodStats.activeDays,
        score,
        league: leagueFor(score),
        level,
        title: titleFor(level),
        rank: i + 1,
        joinOrder,
        badges: badgesFor(entry, i + 1, joinOrder, period),
      };
    });
}

// ── Contribution calendar ────────────────────────────────────────────────

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  count: number;
}

const DAY = 86_400_000;
const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);

/** Slices calendar days to the last `windowDays` UTC dates ending at `now` (inclusive). */
export function sliceCalendarDays(days: CalendarDay[], windowDays: number, now: Date = new Date()): CalendarDay[] {
  const today = dayNumber(now.toISOString().slice(0, 10));
  const start = today - (windowDays - 1);
  return days.filter((d) => {
    const n = dayNumber(d.date);
    return n >= start && n <= today;
  });
}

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

/** One line on each league, for the guide. */
export const LEAGUE_BLURBS: Record<League, string> = {
  spark: "Just getting started. Every first PR and commit counts the most.",
  flame: "Contributing now and then.",
  blaze: "A steady contributor most weeks.",
  comet: "Active almost every week, with real PRs and commits.",
  nova: "Busy all year: lots of PRs, commits and a long streak.",
  supernova: "The most active developers on the board.",
};

export const LEAGUE_ICONS: Record<League, "sparkle" | "flame-kindling" | "flame" | "orbit" | "star" | "sun"> = {
  spark: "sparkle",
  flame: "flame-kindling",
  blaze: "flame",
  comet: "orbit",
  nova: "star",
  supernova: "sun",
};

export const LEAGUE_COLORS: Record<League, string> = {
  spark: "#94a3b8",
  flame: "#f97316",
  blaze: "#ef4444",
  comet: "#22b8cf",
  nova: "#a855f7",
  supernova: "#eab308",
};

/** Readable text colours for league names (WCAG AA >= 4.5:1 on light and dark surfaces). */
export const LEAGUE_TEXT_COLORS: Record<"light" | "dark", Record<League, string>> = {
  light: {
    spark: "#475569",
    flame: "#b84309",
    blaze: "#c81e1e",
    comet: "#0e7490",
    nova: "#7e22ce",
    supernova: "#8c6100",
  },
  dark: {
    spark: "#94a3b8",
    flame: "#fb923c",
    blaze: "#f87171",
    comet: "#22d3ee",
    nova: "#c084fc",
    supernova: "#facc15",
  },
};

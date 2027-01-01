import { neon } from "@neondatabase/serverless";
import type { BadgeAward, Entry, EntryInput, RankSnapshot, RankSnapshotInput, Store } from "./leaderboard.js";
import { parseCardPrefs, type CardPrefs } from "./cardPrefs.js";

/* ----------------------------------------------------------------------------
 * In-memory store: tests and local development without a database.
 * ------------------------------------------------------------------------- */

export class MemoryStore implements Store {
  private counters = new Map<string, { hits: number; endsAt: number }>();
  private blocks = new Map<string, { until: number; reason: string }>();
  private entries = new Map<string, Entry>();
  private cards = new Map<string, CardPrefs>();
  private badges = new Map<string, BadgeAward[]>();
  private snapshots = new Map<string, RankSnapshot>();

  constructor(private readonly clock: () => number = () => Date.now()) {}

  async hit(key: string, windowSec: number): Promise<number> {
    const now = this.clock();
    const c = this.counters.get(key);
    if (!c || c.endsAt <= now) {
      this.counters.set(key, { hits: 1, endsAt: now + windowSec * 1000 });
      return 1;
    }
    c.hits += 1;
    return c.hits;
  }

  async blockedUntil(ipHash: string): Promise<Date | null> {
    const b = this.blocks.get(ipHash);
    return b && b.until > this.clock() ? new Date(b.until) : null;
  }

  async block(ipHash: string, until: Date, reason: string): Promise<void> {
    const prev = this.blocks.get(ipHash);
    this.blocks.set(ipHash, { until: Math.max(prev?.until ?? 0, until.getTime()), reason });
  }

  async upsert(e: EntryInput): Promise<void> {
    const now = new Date(this.clock()).toISOString();
    const prev = this.entries.get(e.login);
    this.entries.set(e.login, {
      ...e,
      checks: (prev?.checks ?? 0) + 1,
      firstCheckedAt: prev?.firstCheckedAt ?? now,
      lastCheckedAt: now,
    });
  }

  async all(): Promise<Entry[]> {
    return [...this.entries.values()].map((e) => ({ ...e }));
  }

  async getCardPrefs(login: string): Promise<CardPrefs | null> {
    return this.cards.get(login.toLowerCase()) ?? null;
  }

  async setCardPrefs(login: string, prefs: CardPrefs): Promise<void> {
    if (!this.entries.has(login.toLowerCase())) throw new Error("not on the board");
    this.cards.set(login.toLowerCase(), prefs);
  }

  async awards(login: string): Promise<BadgeAward[]> {
    return [...(this.badges.get(login.toLowerCase()) ?? [])];
  }

  async addAwards(login: string, awards: BadgeAward[]): Promise<void> {
    const saved = await this.awards(login);
    this.badges.set(login.toLowerCase(), [...saved, ...awards.filter((a) => !saved.some((s) => s.id === a.id && s.tier === a.tier))]);
  }

  async saveRankSnapshots(day: string, entries: readonly RankSnapshotInput[]): Promise<void> {
    for (const entry of entries) {
      const login = entry.login.toLowerCase();
      this.snapshots.set(`${day}:${login}`, { day, login, rank: entry.rank, score: entry.score });
    }
  }

  async previousRankSnapshots(beforeDay: string): Promise<RankSnapshot[]> {
    const previousDay = [...this.snapshots.values()]
      .map((snapshot) => snapshot.day)
      .filter((day) => day < beforeDay)
      .sort()
      .at(-1);
    if (!previousDay) return [];
    return [...this.snapshots.values()]
      .filter((snapshot) => snapshot.day === previousDay)
      .map((snapshot) => ({ ...snapshot }));
  }

  async deleteRankSnapshotsBefore(day: string): Promise<void> {
    for (const [key, snapshot] of this.snapshots) if (snapshot.day < day) this.snapshots.delete(key);
  }

  async cleanup(): Promise<void> {
    const now = this.clock();
    for (const [k, c] of this.counters) if (c.endsAt <= now) this.counters.delete(k);
    for (const [k, b] of this.blocks) if (b.until <= now) this.blocks.delete(k);
  }
}

/* ----------------------------------------------------------------------------
 * Postgres store (Neon serverless driver over HTTP). Schema: db/migrations.
 * ------------------------------------------------------------------------- */

interface Row {
  login: string;
  display_login: string;
  name: string | null;
  avatar_url: string;
  active_weeks: number;
  current_streak: number;
  longest_streak: number;
  contributions: number;
  commits: number;
  prs: number;
  reviews: number;
  repos: number;
  checks: number;
  first_checked_at: string | Date;
  last_checked_at: string | Date;
}

const iso = (v: string | Date) => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());

function toEntry(r: Row): Entry {
  return {
    login: r.login,
    displayLogin: r.display_login,
    name: r.name,
    avatarUrl: r.avatar_url,
    activeWeeks: Number(r.active_weeks),
    currentStreak: Number(r.current_streak),
    longestStreak: Number(r.longest_streak),
    contributions: Number(r.contributions),
    commits: Number(r.commits),
    prs: Number(r.prs),
    reviews: Number(r.reviews),
    repos: Number(r.repos),
    checks: Number(r.checks),
    firstCheckedAt: iso(r.first_checked_at),
    lastCheckedAt: iso(r.last_checked_at),
  };
}

/** Runs one tagged-template query; the interpolated values are sent as parameters. */
export type Sql = (strings: TemplateStringsArray, ...params: unknown[]) => Promise<unknown>;

export class NeonStore implements Store {
  private readonly sql: Sql;

  /** Tests pass their own `sql`, so they don't need a database. */
  constructor(databaseUrl: string, sql: Sql = neon(databaseUrl)) {
    this.sql = sql;
  }

  async hit(key: string, windowSec: number): Promise<number> {
    const rows = (await this.sql`
      insert into rate_limits (key, hits, window_ends_at)
      values (${key}, 1, now() + make_interval(secs => ${windowSec}))
      on conflict (key) do update set
        hits = case when rate_limits.window_ends_at <= now() then 1 else rate_limits.hits + 1 end,
        window_ends_at = case when rate_limits.window_ends_at <= now() then excluded.window_ends_at else rate_limits.window_ends_at end
      returning hits`) as { hits: number }[];
    return Number(rows[0].hits);
  }

  async blockedUntil(ipHash: string): Promise<Date | null> {
    const rows = (await this.sql`
      select blocked_until from ip_blocks where ip_hash = ${ipHash} and blocked_until > now()`) as { blocked_until: string | Date }[];
    return rows.length ? new Date(rows[0].blocked_until) : null;
  }

  async block(ipHash: string, until: Date, reason: string): Promise<void> {
    await this.sql`
      insert into ip_blocks (ip_hash, blocked_until, reason) values (${ipHash}, ${until.toISOString()}, ${reason})
      on conflict (ip_hash) do update set
        blocked_until = greatest(ip_blocks.blocked_until, excluded.blocked_until),
        reason = excluded.reason`;
  }

  async upsert(e: EntryInput): Promise<void> {
    await this.sql`
      insert into leaderboard_entries
        (login, display_login, name, avatar_url, active_weeks, current_streak, longest_streak, contributions, commits, prs, reviews, repos)
      values (${e.login}, ${e.displayLogin}, ${e.name}, ${e.avatarUrl}, ${e.activeWeeks}, ${e.currentStreak}, ${e.longestStreak},
        ${e.contributions}, ${e.commits}, ${e.prs}, ${e.reviews}, ${e.repos})
      on conflict (login) do update set
        display_login = excluded.display_login,
        name = excluded.name,
        avatar_url = excluded.avatar_url,
        active_weeks = excluded.active_weeks,
        current_streak = excluded.current_streak,
        longest_streak = excluded.longest_streak,
        contributions = excluded.contributions,
        commits = excluded.commits,
        prs = excluded.prs,
        reviews = excluded.reviews,
        repos = excluded.repos,
        checks = leaderboard_entries.checks + 1,
        last_checked_at = now()`;
  }

  async getCardPrefs(login: string): Promise<CardPrefs | null> {
    const rows = (await this.sql`select prefs from card_prefs where login = ${login.toLowerCase()}`) as { prefs: unknown }[];
    return rows.length ? parseCardPrefs(rows[0].prefs) : null;
  }

  async setCardPrefs(login: string, prefs: CardPrefs): Promise<void> {
    await this.sql`
      insert into card_prefs (login, prefs) values (${login.toLowerCase()}, ${JSON.stringify(prefs)}::jsonb)
      on conflict (login) do update set prefs = excluded.prefs, updated_at = now()`;
  }

  async awards(login: string): Promise<BadgeAward[]> {
    const rows = (await this.sql`
      select badge_id, tier, earned_at from badge_awards where login = ${login.toLowerCase()}`) as { badge_id: string; tier: number; earned_at: string | Date | null }[];
    return rows.map((r) => ({
      id: r.badge_id as BadgeAward["id"],
      tier: Number(r.tier) as BadgeAward["tier"],
      earnedAt: r.earned_at === null ? null : iso(r.earned_at),
    }));
  }

  async addAwards(login: string, awards: BadgeAward[]): Promise<void> {
    await this.sql`
      insert into badge_awards (login, badge_id, tier, earned_at)
      select ${login.toLowerCase()}, a.id, a.tier, a."earnedAt"
      from jsonb_to_recordset(${JSON.stringify(awards)}::jsonb) as a (id text, tier smallint, "earnedAt" timestamptz)
      on conflict (login, badge_id, tier) do nothing`;
  }

  async saveRankSnapshots(day: string, entries: readonly RankSnapshotInput[]): Promise<void> {
    if (!entries.length) return;

    const logins = entries.map((entry) => entry.login.toLowerCase());
    const ranks = entries.map((entry) => entry.rank);
    const scores = entries.map((entry) => entry.score);

    await this.sql`
      insert into rank_snapshots (day, login, rank, score)
      select ${day}::date, login, rank, score
      from unnest(${logins}::text[], ${ranks}::int[], ${scores}::numeric[])
        as snapshot(login, rank, score)
      on conflict (day, login) do update set rank = excluded.rank, score = excluded.score`;
  }

  async previousRankSnapshots(beforeDay: string): Promise<RankSnapshot[]> {
    const rows = (await this.sql`
      select day::text, login, rank, score
      from rank_snapshots
      where day = (
        select max(day) from rank_snapshots where day < ${beforeDay}::date
      )
      order by rank, login`) as { day: string; login: string; rank: number; score: number }[];
    return rows.map((row) => ({ day: row.day, login: row.login, rank: Number(row.rank), score: Number(row.score) }));
  }

  async deleteRankSnapshotsBefore(day: string): Promise<void> {
    await this.sql`delete from rank_snapshots where day < ${day}::date`;
  }

  async all(): Promise<Entry[]> {
    const rows = (await this.sql`
      select login, display_login, name, avatar_url, active_weeks, current_streak, longest_streak, contributions,
             commits, prs, reviews, repos,
             checks, first_checked_at, last_checked_at
      from leaderboard_entries`) as Row[];
    return rows.map(toEntry);
  }

  async cleanup(): Promise<void> {
    await this.sql`delete from rate_limits where window_ends_at < now() - interval '1 hour'`;
    await this.sql`delete from ip_blocks where blocked_until < now()`;
  }
}

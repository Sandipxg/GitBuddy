# Database

Neon Postgres (project `gitbuddy`, region `aws-us-east-1`, Postgres 17), used only by the live leaderboard ([D-017](./Decisions.md#d-017--live-leaderboard-on-neon-postgres)). Sign-in still needs no database (D-013).

- **Connection:** `DATABASE_URL` (pooled connection string) on Vercel → Production. Accessed over HTTP with `@neondatabase/serverless`.
<<<<<<< HEAD
- **Migrations:** plain SQL files in [`db/migrations/`](../db/migrations), applied in order. Every statement is idempotent (`create … if not exists`). Applied so far: `001_leaderboard.sql`, `002_leaderboard_activity.sql`, `003_leaderboard_pulse.sql`, `004_card_prefs.sql`, `005_leaderboard_periods.sql`.
=======
- **Migrations:** plain SQL files in [`db/migrations/`](../db/migrations), applied in order. Every statement is idempotent (`create … if not exists`). The repository migrations include `001_leaderboard.sql`, `002_leaderboard_activity.sql`, `003_leaderboard_pulse.sql`, `004_card_prefs.sql`, `005_rank_snapshots.sql`, and `006_badge_awards.sql`.
>>>>>>> upstream/Contributors-branch

## Schema

```mermaid
erDiagram
  leaderboard_entries {
    text login PK "lower-case GitHub login"
    text display_login
    text name
    text avatar_url
    int active_weeks "of the last 52"
    int current_streak "days"
    int longest_streak "days, last 12 months"
    int contributions "last 12 months"
    int commits "last 12 months"
    int prs "last 12 months"
    int reviews "last 12 months"
    int repos "committed to, last 12 months"
    real week_score "nullable, 7-day Pulse (005)"
    int week_active_days "nullable, 0..7 (005)"
    int week_longest_streak "nullable, 7d (005)"
    int week_contributions "nullable, 7d (005)"
    int week_commits "nullable, 7d (005)"
    int week_prs "nullable, 7d (005)"
    int week_reviews "nullable, 7d (005)"
    int week_repos "nullable, 7d (005)"
    real month_score "nullable, 30-day Pulse (005)"
    int month_active_days "nullable, 0..30 (005)"
    int month_longest_streak "nullable, 30d (005)"
    int month_contributions "nullable, 30d (005)"
    int month_commits "nullable, 30d (005)"
    int month_prs "nullable, 30d (005)"
    int month_reviews "nullable, 30d (005)"
    int month_repos "nullable, 30d (005)"
    int checks "times this account checked its rank"
    timestamptz first_checked_at "tie-breaker"
    timestamptz last_checked_at
  }
  rate_limits {
    text key PK "user:<login> · ip:10m:<hash> · ip:24h:<hash>"
    int hits
    timestamptz window_ends_at
  }
  ip_blocks {
    text ip_hash PK "salted SHA-256, never the raw IP"
    timestamptz blocked_until
    text reason
    timestamptz created_at
  }
  badge_awards {
    text login PK "references leaderboard_entries"
    text badge_id PK "badge family, e.g. streak"
    smallint tier PK "1 Bronze to 4 Legendary"
    timestamptz earned_at "null: earned before history was kept"
  }
  leaderboard_entries ||--o{ badge_awards : earned
  rank_snapshots {
    date day PK "UTC snapshot date"
    text login PK "lower-case GitHub login"
    int rank
    numeric score
  }
```

| Table | Purpose | Notes |
|---|---|---|
| `leaderboard_entries` | One row per GitHub account that checked its rank: raw activity only | No score column: scores are relative to the whole board, so they're computed on read |
| `rate_limits` | Fixed-window counters (per username 24 h, per IP 10 min and 24 h) | Upsert resets a window once it has ended; expired rows are deleted occasionally |
| `ip_blocks` | 24-hour blocks for IPs that spam checks | Stores `sha256(LEADERBOARD_SALT + ip)` only |
| `badge_awards` | One row per badge tier a contributor has earned | See [below](#badge_awards-d-029) |
| `rank_snapshots` | One ranked snapshot per contributor per UTC day | `(day, login)` primary key; snapshots older than 60 days are removed |

## Ranking: GitBuddy Pulse

In `src/server/scoring.ts` ([D-018](./Decisions.md#d-018--gitbuddy-pulse-leagues-and-badges), [D-029](./Decisions.md#d-029--weekly-and-monthly-leaderboard-boards)). Boards exist for `year` (last 12 months, default), `month` (last 30 days) and `week` (last 7 days). On every read the server loads all entries, filters out stale rows for shorter boards (`last_checked_at` older than 7 days for `week`, 30 days for `month`), and computes:

1. **Pulse (0–100):** six parts, each worth `points × value / (value + half)`.

   | Part | Points | `year` half | `month` (30d) half | `week` (7d) half |
   |---|---|---|---|---|
   | Regularity (`activeWeeks` on year, `activeDays` on month/week) | 25 | 10 | 8 | 3 |
   | Pull requests | 25 | 25 | 3 | 1 |
   | Commits | 20 | 300 | 30 | 10 |
   | Reviews | 10 | 15 | 2 | 1 |
   | Repositories | 10 | 8 | 3 | 2 |
   | Longest streak (days) | 10 | 14 | 5 | 3 |

   Pulse is absolute: it doesn't depend on anyone else on the board.
2. **Rank:** Pulse desc, then contributions desc, then who joined first, then login.
3. **League:** Spark 0, Flame 15, Blaze 30, Comet 50, Nova 65, Supernova 80.
4. **Level and title:** level = `floor(sqrt(contributions / 10)) + 1` (always from 12-month contributions). Titles (D-022): Newcomer (1), Apprentice (2), Contributor (4), Builder (7), Veteran (11), Expert (15), Legend (20+).
5. **Join order:** position by `first_checked_at` (1 = first to join), for the Founding 100 badge.
6. **Badges (10 families, D-022, D-023):** each shows the highest tier earned: Bronze, Silver, Gold or Legendary. Highest tier first, then family order. On `week` and `month` boards, **Top of the board** reflects the rank on the active period's board, while the other 9 families remain based on 12-month / global stats.

| Badge | Icon | Bronze | Silver | Gold | Legendary |
|---|---|---|---|---|---|
| Top of the board | trophy | top 25 | top 10 | top 3 (Podium) | #1 |
| Pull requests | git-pull-request | 1 | 25 | 100 | 250 |
| Streak (best run) | flame | 7 days | 30 days | 100 days | 200 days |
| Regular (active weeks) | calendar-check | 13 | 26 | 48 | 52 (every week) |
| Commits | git-commit | 100 | 500 | 2,000 | 5,000 |
| Reviewer | eye | 1 | 10 | 50 | 200 |
| Explorer (repositories) | folder-git | 5 | 15 | 40 | 100 |
| Contributions | sprout | 100 | 500 | 2,000 | 5,000 |
| On fire (streak running now) | zap | 3 days | 7 days | 30 days | 100 days |
| Founding 100 | rocket | | | first 100 to join | |

Thresholds were set from the real board on 2026-12-28 (median: 17 PRs, 334 commits, 0 reviews, 18 repos, 10-day best streak), so most people earn a few bronze badges on day one and gold stays rare.

Reading all rows is fine for thousands of entries; past that, cache the ranked board or precompute it on a schedule.

Migrations 002 and 003 each cleared the board, because the stored activity changed meaning; migration 005 is **additive** and keeps all existing rows valid for `year` (with `week_*` / `month_*` nullable until a user re-checks).


## `card_prefs` (D-028)
| Column | Type | Notes |
|---|---|---|
| login | text, primary key | references `leaderboard_entries.login`, deleted with it |
| prefs | jsonb | `{ color, theme, badges, stats }`, validated by `src/server/cardPrefs.ts` |
| updated_at | timestamptz | |

Migration: `db/migrations/004_card_prefs.sql`.

## `badge_awards` (D-029)
| Column | Type | Notes |
|---|---|---|
| login | text | references `leaderboard_entries.login`, deleted with it |
| badge_id | text | badge family from `BADGE_FAMILIES`, e.g. `streak` |
| tier | smallint | 1 Bronze, 2 Silver, 3 Gold, 4 Legendary |
| earned_at | timestamptz, nullable | the rank check that first saw the tier; `null` when it was held before history was kept |

Primary key `(login, badge_id, tier)`: a tier is stored once and keeps its first date. Until the migration has run, rank checks and the board work without history.

Migration: `db/migrations/006_badge_awards.sql`.

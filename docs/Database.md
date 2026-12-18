# Database

Neon Postgres (project `gitbuddy`, region `aws-us-east-1`, Postgres 17), used only by the live leaderboard ([D-017](./Decisions.md#d-017--live-leaderboard-on-neon-postgres)). Sign-in still needs no database (D-013).

- **Connection:** `DATABASE_URL` (pooled connection string) on Vercel → Production. Accessed over HTTP with `@neondatabase/serverless`.
- **Migrations:** plain SQL files in [`db/migrations/`](../db/migrations), applied in order. Every statement is idempotent (`create … if not exists`). Applied so far: `001_leaderboard.sql`, `002_leaderboard_activity.sql`, `003_leaderboard_pulse.sql`.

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
```

| Table | Purpose | Notes |
|---|---|---|
| `leaderboard_entries` | One row per GitHub account that checked its rank: raw activity only | No score column: scores are relative to the whole board, so they're computed on read |
| `rate_limits` | Fixed-window counters (per username 24 h, per IP 10 min and 24 h) | Upsert resets a window once it has ended; expired rows are deleted occasionally |
| `ip_blocks` | 24-hour blocks for IPs that spam checks | Stores `sha256(LEADERBOARD_SALT + ip)` only |

## Ranking: GitBuddy Pulse

In `src/server/scoring.ts` ([D-018](./Decisions.md#d-018--gitbuddy-pulse-leagues-and-badges)). Everything covers the last 12 months. On every read the server loads all entries and:

1. **Pulse (0–100):** six parts, each worth `points × value / (value + half)`.

   | Part | Points | Half value |
   |---|---|---|
   | Regularity (active weeks) | 25 | 10 |
   | Pull requests | 25 | 25 |
   | Commits | 20 | 300 |
   | Reviews | 10 | 15 |
   | Repositories | 10 | 8 |
   | Longest streak (days) | 10 | 14 |

   Pulse is absolute: it doesn't depend on anyone else on the board.
2. **Rank:** Pulse desc, then contributions desc, then who joined first, then login.
3. **League:** Spark 0, Flame 15, Blaze 30, Comet 50, Nova 65, Supernova 80.
4. **Level:** `floor(sqrt(contributions / 10)) + 1`.
5. **Badges (11):** Podium (top 3), Top 10, Marathon (30-day streak), Every Week (48 of 52 weeks), Commit Machine (1,000 commits), PR Pro (50 PRs), Reviewer (25 reviews), Explorer (10+ repos), Centurion (100 contributions), On Fire (7+ day streak now), First PR.

Reading all rows is fine for thousands of entries; past that, cache the ranked board or precompute it on a schedule.

Migrations 002 and 003 each cleared the board, because the stored activity changed meaning; users re-check to rejoin.

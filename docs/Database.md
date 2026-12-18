# Database

Neon Postgres (project `gitbuddy`, region `aws-us-east-1`, Postgres 17), used only by the live leaderboard ([D-017](./Decisions.md#d-017--live-leaderboard-on-neon-postgres)). Sign-in still needs no database (D-013).

- **Connection:** `DATABASE_URL` (pooled connection string) on Vercel → Production. Accessed over HTTP with `@neondatabase/serverless`.
- **Migrations:** plain SQL files in [`db/migrations/`](../db/migrations), applied in order. Every statement is idempotent (`create … if not exists`). Applied so far: `001_leaderboard.sql`, `002_leaderboard_activity.sql`.

## Schema

```mermaid
erDiagram
  leaderboard_entries {
    text login PK "lower-case GitHub login"
    text display_login
    text name
    text avatar_url
    int active_days "days active in the last 365"
    int streak "current streak"
    bigint commits "lifetime"
    int prs "lifetime"
    int reviews "lifetime"
    int repos "committed to in the last year"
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

## Ranking

Adapted from DevTrack ([D-018](./Decisions.md#d-018--devtrack-ranking-rules-for-the-leaderboard)), in `src/server/scoring.ts`. On every read the server loads all entries and:

1. Scores each from 0 to 1000: consistency 30% (`0.7 × active days + 0.3 × streak`), impact 30% (`PRs + 0.5 × reviews`), volume 25% (commits), breadth 15% (repos). Each signal is `log1p(value) / log1p(target)` (targets 365 / 300 / 2000 / 50), blended with the user's percentile on the board. The percentile share grows from 0 (one user) to half (21+ users). No activity at all scores 0.
2. Ranks by score desc, then DevTrack's legacy score (`streak × 5 + commits + PRs × 3`) desc, then login asc, so every rank is unique.
3. Adds tier (Bronze 0, Silver 200, Gold 400, Platinum 600, Diamond 750, Legend 900), XP (`commits × 10 + PRs × 40 + reviews × 15`) and level (`XP for level n = ⌈100 × (n − 1)^1.5⌉`).

Reading all rows is fine for thousands of entries; past that, cache the ranked board or precompute it on a schedule.

Migration 002 cleared entries scored by the old popularity formula: they can't be compared with activity scores, and users re-check to rejoin.

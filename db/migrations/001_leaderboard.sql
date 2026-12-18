-- 001: live leaderboard, rate limits and IP blocks (D-017).
-- Apply once per database; every statement is idempotent.

-- One row per GitHub account that has checked its rank. `login` is lower-case.
create table if not exists leaderboard_entries (
  login            text primary key check (login = lower(login)),
  display_login    text not null,
  name             text,
  avatar_url       text not null,
  score            bigint not null check (score >= 0),
  stars            integer not null default 0,
  followers        integer not null default 0,
  public_repos     integer not null default 0,
  checks           integer not null default 1,
  first_checked_at timestamptz not null default now(),
  last_checked_at  timestamptz not null default now()
);
-- Ranking order: score, then whoever got there first.
create index if not exists leaderboard_entries_rank_idx on leaderboard_entries (score desc, first_checked_at asc);

-- Fixed-window counters: per username per 24 h, per IP per 10 min and per 24 h.
create table if not exists rate_limits (
  key            text primary key,
  hits           integer not null,
  window_ends_at timestamptz not null
);
create index if not exists rate_limits_window_idx on rate_limits (window_ends_at);

-- IPs blocked for spamming. Stored as a salted SHA-256 hash, never the raw address.
create table if not exists ip_blocks (
  ip_hash       text primary key,
  blocked_until timestamptz not null,
  reason        text not null,
  created_at    timestamptz not null default now()
);

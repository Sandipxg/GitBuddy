-- 005: daily leaderboard rank snapshots (D-029).
-- Additive and idempotent; apply after 004_card_prefs.sql.

create table if not exists rank_snapshots (
  day   date not null,
  login text not null check (login = lower(login)),
  rank  integer not null check (rank > 0),
  score numeric(5, 1) not null check (score >= 0),
  primary key (day, login)
);

create index if not exists rank_snapshots_day_rank_idx on rank_snapshots (day, rank);

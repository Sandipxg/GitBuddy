-- 002: rank by GitHub activity, DevTrack-style (D-018).
-- Scores are relative to the whole board, so they're computed when the board
-- is read; the table keeps only the raw activity per user. Earlier entries
-- were scored by profile popularity and can't be compared, so they're cleared
-- (users re-check to rejoin). Apply once, after 001.

delete from leaderboard_entries;

drop index if exists leaderboard_entries_rank_idx;
alter table leaderboard_entries
  drop column if exists score,
  drop column if exists stars,
  drop column if exists followers,
  drop column if exists public_repos;

alter table leaderboard_entries
  add column if not exists active_days integer not null default 0 check (active_days >= 0),
  add column if not exists streak      integer not null default 0 check (streak >= 0),
  add column if not exists commits     bigint  not null default 0 check (commits >= 0),
  add column if not exists prs         integer not null default 0 check (prs >= 0),
  add column if not exists reviews     integer not null default 0 check (reviews >= 0),
  add column if not exists repos       integer not null default 0 check (repos >= 0);

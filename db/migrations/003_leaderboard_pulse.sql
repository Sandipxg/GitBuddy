-- 003: GitBuddy Pulse (D-018). Activity over the last 12 months only:
-- active weeks, current and longest streak, contributions, commits, PRs,
-- reviews and repos. Entries from 002 measured different things, so they're
-- cleared (users re-check to rejoin). Apply once, after 002.

delete from leaderboard_entries;

alter table leaderboard_entries
  drop column if exists active_days,
  drop column if exists streak;

alter table leaderboard_entries
  add column if not exists active_weeks   integer not null default 0 check (active_weeks between 0 and 53),
  add column if not exists current_streak integer not null default 0 check (current_streak >= 0),
  add column if not exists longest_streak integer not null default 0 check (longest_streak >= 0),
  add column if not exists contributions  integer not null default 0 check (contributions >= 0);

alter table leaderboard_entries alter column commits type integer;

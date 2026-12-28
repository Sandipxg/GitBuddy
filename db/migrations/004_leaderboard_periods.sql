-- 004: weekly and monthly leaderboard boards (D-020).
-- Additive: unlike 002 and 003, this does NOT clear leaderboard_entries.
-- Existing rows stay valid for the yearly board and populate week/month
-- columns on their next rank check. Apply once, after 003.

alter table leaderboard_entries
  add column if not exists week_score           real    check (week_score is null or (week_score >= 0 and week_score <= 100)),
  add column if not exists week_active_days     integer check (week_active_days is null or week_active_days between 0 and 7),
  add column if not exists week_longest_streak  integer check (week_longest_streak is null or week_longest_streak >= 0),
  add column if not exists week_contributions   integer check (week_contributions is null or week_contributions >= 0),
  add column if not exists week_commits         integer check (week_commits is null or week_commits >= 0),
  add column if not exists week_prs             integer check (week_prs is null or week_prs >= 0),
  add column if not exists week_reviews         integer check (week_reviews is null or week_reviews >= 0),
  add column if not exists week_repos           integer check (week_repos is null or week_repos >= 0),
  add column if not exists month_score          real    check (month_score is null or (month_score >= 0 and month_score <= 100)),
  add column if not exists month_active_days    integer check (month_active_days is null or month_active_days between 0 and 30),
  add column if not exists month_longest_streak integer check (month_longest_streak is null or month_longest_streak >= 0),
  add column if not exists month_contributions  integer check (month_contributions is null or month_contributions >= 0),
  add column if not exists month_commits        integer check (month_commits is null or month_commits >= 0),
  add column if not exists month_prs            integer check (month_prs is null or month_prs >= 0),
  add column if not exists month_reviews        integer check (month_reviews is null or month_reviews >= 0),
  add column if not exists month_repos          integer check (month_repos is null or month_repos >= 0);

create index if not exists leaderboard_entries_week_rank_idx
  on leaderboard_entries (week_score desc, first_checked_at asc)
  where week_score is not null;

create index if not exists leaderboard_entries_month_rank_idx
  on leaderboard_entries (month_score desc, first_checked_at asc)
  where month_score is not null;

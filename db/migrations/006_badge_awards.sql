-- 006: badge history (D-029). One row per badge tier a user has earned, with
-- the date it was first seen. earned_at is null when they already had the tier
-- before history was kept. Additive; apply once, after 005.

create table if not exists badge_awards (
  login     text not null references leaderboard_entries (login) on delete cascade,
  badge_id  text not null,
  tier      smallint not null,
  earned_at timestamptz,
  primary key (login, badge_id, tier)
);

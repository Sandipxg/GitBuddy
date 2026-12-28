-- 004: card customization (D-028). One row per user who changed their rank
-- card: colour, default theme, which badges to show, stat tiles on or off.
-- Additive; apply once, after 003.

create table if not exists card_prefs (
  login      text primary key references leaderboard_entries (login) on delete cascade,
  prefs      jsonb not null,
  updated_at timestamptz not null default now()
);

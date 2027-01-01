-- 005: GitHub Wrap link previews (T-050). A small summary of a user's year,
-- saved when they open their own wrap, so /wrap/<login> links can show their
-- numbers in LinkedIn / X / WhatsApp previews. Additive; apply once, after 004.

create table if not exists wrap_snapshots (
  login      text not null,
  year       int  not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (login, year)
);

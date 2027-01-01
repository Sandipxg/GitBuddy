# API

Three Vercel functions under `api/`. Everything else is the SPA calling the GitHub REST API from the browser.

## `/api/auth/*` (Better Auth)
GitHub sign-in, session and access token. See [Architecture → Sign-in](./Architecture.md#sign-in).

<<<<<<< HEAD
## `GET /api/leaderboard?limit=10[&user=login][&league=comet][&period=week|month|year]`
Public. Returns the top entries and the total number of ranked accounts for the requested period. With `user`, also that account's entry as `me` (`null` if it isn't ranked on that board).

- `limit`: 1–50 (default 10).
- `league`: `spark`, `flame`, `blaze`, `comet`, `nova` or `supernova`. `top` then holds only that league. `rank`, `total` and `me` stay those of the whole board for the active period. Any other value answers `400 invalid_league`.
- `period`: `week` (last 7 days), `month` (last 30 days), or `year` (last 12 months, default). Any other value answers `400 invalid_period`. For `week` and `month`, only entries refreshed within the last 7 or 30 days are included.
=======
## `GET /api/leaderboard?limit=10[&user=login][&league=comet]`
Public. Returns the top entries and the total number of ranked accounts. With `user`, also that account's entry as `me` (`null` if it isn't ranked) and its badge history as `awards` (D-029).

- `limit`: 1–50 (default 10).
- `league`: `spark`, `flame`, `blaze`, `comet`, `nova` or `supernova`. `top` then holds only that league. `rank`, `total` and `me` stay those of the whole board. Any other value answers `400 invalid_league`.
- Each entry includes `movement`: the previous snapshot rank minus the current rank. Positive values mean the contributor moved up; negative values mean they moved down; `0` means unchanged; `null` means there is no earlier snapshot and the UI displays `New`.
>>>>>>> upstream/Contributors-branch
- Cached at the CDN for 10 s (`s-maxage=10, stale-while-revalidate=30`).

```json
{ "top": [{ "rank": 1, "login": "octocat", "displayLogin": "octocat", "name": "The Octocat", "avatarUrl": "…",
            "score": 77.1, "league": "nova", "level": 12, "title": "Veteran", "joinOrder": 14,
            "badges": [{ "id": "rank", "tier": 3, "label": "Podium", "description": "In the top 3 of the GitBuddy board", "icon": "trophy" }],
            "//": "tier: 1 Bronze, 2 Silver, 3 Gold, 4 Legendary",
            "activeWeeks": 44, "currentStreak": 9, "longestStreak": 44, "contributions": 1320, "movement": null,
            "commits": 1100, "prs": 88, "reviews": 44, "repos": 15,
            "checks": 2, "firstCheckedAt": "…", "lastCheckedAt": "…" }],
  "total": 128, "me": null }
```

## `POST /api/card`
Signed in (session cookie). Body `{ "prefs": { "color": "league|orange|blue|purple|green|pink|mono", "theme": "dark|light", "badges": ["streak", …] | null, "stats": true } }`. Saves your own card settings (D-028); unknown values fall back to defaults. `401 sign_in_required`, `404 not_ranked` before your first rank check. `GET /api/card?user=login&format=prefs` returns a user's settings.

## `GET /api/card?user=login[&theme=light][&format=png]`
Public. The user's rank card as `image/svg+xml` (480 px wide) for a GitHub profile README: rank, Pulse, league (with icon), title and level, four stats and up to nine earned badges drawn as embroidered patches (bronze, silver, gold, legendary; D-023). The avatar is embedded as a `data:` URI because GitHub's image proxy won't load images nested in an SVG. Unranked users get an "isn't on the board yet" card. With `format=png` the same card comes back as a 1200 px wide PNG (link previews; D-027). Cached at the CDN for 30 minutes (5 minutes when unranked).

README snippet (the page offers it with a Copy button):

```markdown
[![GitBuddy rank](https://gitbuddy-project.vercel.app/api/card?user=octocat)](https://gitbuddy-project.vercel.app/leaderboard)
```

## `POST /api/leaderboard`
Ranks **the signed-in user**. Body: `{ "username": "<their GitHub login>" }`. Header: `Authorization: Bearer <GitHub access token>` (the app gets it from Better Auth's `getAccessToken`). The server uses the session's login when there is one, else `username`, reads that user's activity from GitHub's GraphQL API with the token, and refuses with `403 token_mismatch` unless the token's owner (`viewer`) is that user. The token is never stored. So nobody can add or refresh someone else.

```json
{ "entry": { "rank": 3, "score": 64.2, "league": "comet", "…": "…" }, "total": 128, "previousRank": 7, "checksLeft": 2,
  "newBadges": [{ "id": "streak", "tier": 2, "label": "30-day streak", "description": "…", "icon": "flame" }],
  "awards": [{ "id": "streak", "tier": 1, "earnedAt": null }, { "id": "streak", "tier": 2, "earnedAt": "2027-02-03T09:12:00.000Z" }] }
```

- `newBadges`: badges first earned since the last check, only the highest new tier of each. Empty on a first check.
- `awards`: every tier the user has ever earned, including lapsed ones. `earnedAt` is the check that first saw it, or `null` when they already had it before history was kept. `awards` itself is `null` when the history couldn't be read or saved.

| Status | `error` | When |
|---|---|---|
| 401 | `sign_in_required` | No Bearer token, or GitHub rejected the token |
| 403 | `token_mismatch` | The token belongs to a different GitHub account than `username` |
| 400 | `invalid_username` | Bad login |
| 404 | `not_found` | GitHub has no such user (organizations included) |
| 429 | `user_limit` | This account already had 3 successful checks in 24 h (`Retry-After`) |
| 429 | `ip_blocked` | More than 10 checks in 10 min or 30 in 24 h from one IP: blocked for 24 h (`Retry-After`) |
| 503 | `github_unavailable` / `not_configured` | GitHub failing, or no `DATABASE_URL` in production |

Error bodies are `{ "error": "<code>", "message": "<text for people>" }`.

## `GET /api/cron/snapshot`

Protected daily snapshot job. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`. It ranks the current board, upserts the entries for the current UTC day, and removes snapshots older than 60 days. Requests without the correct secret receive `401`.

Local development (`vite dev`, no `VERCEL` env) also accepts `{ "username": "…" }` without sign-in, reads GitHub with the server's `GITHUB_TOKEN`, and uses an in-memory board unless `DATABASE_URL` is set.

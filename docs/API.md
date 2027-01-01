# API

Three Vercel functions under `api/`. Everything else is the SPA calling the GitHub REST API from the browser.

## `/api/auth/*` (Better Auth)
GitHub sign-in, session and access token. See [Architecture → Sign-in](./Architecture.md#sign-in).

## `GET /api/leaderboard?limit=10[&user=login][&league=comet]`
Public. Returns the top entries and the total number of ranked accounts. With `user`, also that account's entry as `me` (`null` if it isn't ranked).

- `limit`: 1–50 (default 10).
- `league`: `spark`, `flame`, `blaze`, `comet`, `nova` or `supernova`. `top` then holds only that league. `rank`, `total` and `me` stay those of the whole board. Any other value answers `400 invalid_league`.
- Cached at the CDN for 10 s (`s-maxage=10, stale-while-revalidate=30`).

```json
{ "top": [{ "rank": 1, "login": "octocat", "displayLogin": "octocat", "name": "The Octocat", "avatarUrl": "…",
            "score": 77.1, "league": "nova", "level": 12, "title": "Veteran", "joinOrder": 14,
            "badges": [{ "id": "rank", "tier": 3, "label": "Podium", "description": "In the top 3 of the GitBuddy board", "icon": "trophy" }],
            "//": "tier: 1 Bronze, 2 Silver, 3 Gold, 4 Legendary",
            "activeWeeks": 44, "currentStreak": 9, "longestStreak": 44, "contributions": 1320,
            "commits": 1100, "prs": 88, "reviews": 44, "repos": 15,
            "checks": 2, "firstCheckedAt": "…", "lastCheckedAt": "…" }],
  "total": 128, "me": null }
```

## `GET /api/wrap?user=login[&year=2026]`
Public. The GitHub Wrap link-preview image, a 1200×627 PNG in the Paper theme: a fan of four story pages (contributions, longest streak, busiest month, developer type) from the user's saved numbers, or "???" pages when nothing is saved. Cached 1 hour (10 minutes for the teaser). Used as `og:image` for `/wrap/<login>` links.

## `GET /api/wrap?match=1&user=login&c=&p=&r=&s=&d=&o=`
Public. "Your GitBuddy": the ranked developer whose year is closest to the numbers given (contributions, pull requests, reviews, longest streak, active days, repositories), excluding `user`. Returns `{ match: { login, name, avatarUrl, league, rank, total, similarity (1–99), stats } | null }`. Cached 10 minutes.

## `POST /api/wrap`
Signed in (session cookie) plus the user's GitHub token as `Authorization: Bearer`. Body `{ "year": 2026 }` (optional, defaults to the wrap year). The server fetches the year from GitHub with that token, checks the token belongs to the signed-in user (`403 token_mismatch` otherwise) and saves the summary. `401 sign_in_required`. The Wrap page calls this automatically when you open your own wrap.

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
{ "entry": { "rank": 3, "score": 64.2, "league": "comet", "…": "…" }, "total": 128, "previousRank": 7, "checksLeft": 2 }
```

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

Local development (`vite dev`, no `VERCEL` env) also accepts `{ "username": "…" }` without sign-in, reads GitHub with the server's `GITHUB_TOKEN`, and uses an in-memory board unless `DATABASE_URL` is set.

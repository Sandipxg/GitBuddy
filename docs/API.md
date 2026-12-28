# API

Three Vercel functions under `api/`. Everything else is the SPA calling the GitHub REST API from the browser.

## `/api/auth/*` (Better Auth)
GitHub sign-in, session and access token. See [Architecture → Sign-in](./Architecture.md#sign-in).

## `GET /api/leaderboard?limit=10[&user=login][&period=week|month|year]`
Public. Returns the top entries and the total number of ranked accounts for the requested period. With `user`, also that account's entry as `me` (`null` if it isn't ranked on that board).

- `limit`: 1–50 (default 10).
- `period`: `week` (last 7 days), `month` (last 30 days), or `year` (last 12 months, default). Any other value returns `400 invalid_period`. For `week` and `month`, only entries refreshed within the last 7 or 30 days are included.
- Cached at the CDN for 10 s (`s-maxage=10, stale-while-revalidate=30`).

```json
{ "top": [{ "rank": 1, "login": "octocat", "displayLogin": "octocat", "name": "The Octocat", "avatarUrl": "…",
            "score": 77.1, "league": "nova", "level": 12,
            "badges": [{ "id": "podium", "label": "Podium", "description": "Top 3 on the GitBuddy board" }],
            "activeWeeks": 44, "currentStreak": 9, "longestStreak": 44, "contributions": 1320,
            "commits": 1100, "prs": 88, "reviews": 44, "repos": 15,
            "checks": 2, "firstCheckedAt": "…", "lastCheckedAt": "…" }],
  "total": 128, "me": null }
```

## `GET /api/card?user=login[&theme=light]`
Public. The user's rank card as `image/svg+xml` (480 px wide) for a GitHub profile README: rank, Pulse, league, level, four stats and earned badges. The avatar is embedded as a `data:` URI because GitHub's image proxy won't load images nested in an SVG. Unranked users get an "isn't on the board yet" card. Cached at the CDN for 30 minutes (5 minutes when unranked).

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
| 429 | `user_limit` | This account already checked 3 times in 24 h (`Retry-After`) |
| 429 | `ip_blocked` | More than 10 checks in 10 min or 30 in 24 h from one IP: blocked for 24 h (`Retry-After`) |
| 503 | `github_unavailable` / `not_configured` | GitHub failing, or no `DATABASE_URL` in production |

Error bodies are `{ "error": "<code>", "message": "<text for people>" }`.

Local development (`vite dev`, no `VERCEL` env) also accepts `{ "username": "…" }` without sign-in, reads GitHub with the server's `GITHUB_TOKEN`, and uses an in-memory board unless `DATABASE_URL` is set.

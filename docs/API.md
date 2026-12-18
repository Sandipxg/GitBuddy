# API

Two Vercel functions under `api/`. Everything else is the SPA calling the GitHub REST API from the browser.

## `/api/auth/*` (Better Auth)
GitHub sign-in, session and access token. See [Architecture → Sign-in](./Architecture.md#sign-in).

## `GET /api/leaderboard?limit=10`
Public. Returns the top entries and the total number of ranked accounts.

- `limit`: 1–50 (default 10).
- Cached at the CDN for 10 s (`s-maxage=10, stale-while-revalidate=30`).

```json
{ "top": [{ "rank": 1, "login": "octocat", "displayLogin": "octocat", "name": "The Octocat", "avatarUrl": "…",
            "score": 812, "tier": "diamond", "xp": 25400, "level": 19,
            "activeDays": 240, "streak": 12, "commits": 1900, "prs": 120, "reviews": 40, "repos": 18,
            "checks": 2, "firstCheckedAt": "…", "lastCheckedAt": "…" }],
  "total": 128 }
```

## `POST /api/leaderboard`
Ranks **the signed-in account** (GitHub session cookie). Send the user's GitHub access token as `Authorization: Bearer <token>` (the app gets it from Better Auth's `getAccessToken`). The server reads the user's contribution activity from GitHub's GraphQL API with that token, checks the token belongs to the signed-in account, and never stores it. A typed username is ignored on Vercel, so nobody can add or refresh someone else. Scores, tiers and ranks follow DevTrack's rules ([Database → Ranking](./Database.md#ranking)).

```json
{ "entry": { "rank": 3, "score": 640, "tier": "platinum", "…": "…" }, "total": 128, "previousRank": 7, "checksLeft": 2 }
```

| Status | `error` | When |
|---|---|---|
| 401 | `sign_in_required` | Not signed in, no Bearer token, or GitHub rejected the token |
| 403 | `token_mismatch` | The token belongs to a different GitHub account |
| 400 | `invalid_username` | Bad login |
| 404 | `not_found` | GitHub has no such user (organizations included) |
| 429 | `user_limit` | This account already checked 3 times in 24 h (`Retry-After`) |
| 429 | `ip_blocked` | More than 10 checks in 10 min or 30 in 24 h from one IP: blocked for 24 h (`Retry-After`) |
| 503 | `github_unavailable` / `not_configured` | GitHub failing, or no `DATABASE_URL` in production |

Error bodies are `{ "error": "<code>", "message": "<text for people>" }`.

Local development (`vite dev`, no `VERCEL` env) also accepts `{ "username": "…" }` without sign-in, reads GitHub with the server's `GITHUB_TOKEN`, and uses an in-memory board unless `DATABASE_URL` is set.

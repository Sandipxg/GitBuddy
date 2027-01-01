# Architecture

A single-page app with one serverless function. The browser talks directly to the GitHub REST API with the signed-in user's token; the only server code is `api/auth.ts` (Better Auth), which handles GitHub sign-in and keeps the session in encrypted cookies. There is no database.

## Stack
| Layer | Tool | Why |
|---|---|---|
| UI | React 19 + Vite (rolldown-vite) | SPA, no SEO needs beyond the landing page |
| Language | TypeScript (`strict`) | [D-001](./Decisions.md#d-001--adopt-typescript-incrementally) |
| Server data | TanStack Query (+ sessionStorage persister) | [D-004](./Decisions.md#d-004--tanstack-query-for-server-data-zustand-for-client-state) |
| Analytics | Vercel Web Analytics (`@vercel/analytics`, cookie-less) | [D-021](./Decisions.md#d-021--vercel-web-analytics) |
| Auth | Better Auth (GitHub provider, cookie-only sessions) on a Vercel function | [D-013](./Decisions.md#d-013--compulsory-github-sign-in-with-better-auth-no-database) |
| Client state | Zustand (persisted to localStorage) | [D-004](./Decisions.md#d-004--tanstack-query-for-server-data-zustand-for-client-state) |
| Routing | ~60-line History-API router (`src/lib/router.ts`) | [D-007](./Decisions.md#d-007--tiny-in-house-router) |
| Charts | Recharts | |
| Animation | Motion (`motion/react`) + React Bits components | [D-015](./Decisions.md#d-015--react-bits-components-vendored-as-source) |
| Icons & fonts | Lucide, Onest / Tektur / Caveat Brush / Doto / Geist Mono (Fontsource, self-hosted) | [D-020](./Decisions.md#d-020--design-v4-playful-light-first-theme) |
| PDF | html2canvas / html-to-image → jsPDF (lazy-loaded) | |
| Tests | Vitest + Testing Library | [D-003](./Decisions.md#d-003--vitest--testing-library-github-actions-ci) |
| CI | GitHub Actions | |

## System overview
```mermaid
flowchart LR
  U[Browser] --> R[router.ts<br/>/ landing · /docs · /app · /me · /card/:user · /analyze/:user · /compare/:a/:b · /repo/:owner/:name · /repo-compare/… · /programs/:id · /contributions/:user]
  R --> P[Pages]
  P --> H[useGithubProfile<br/>useRepoInsights · useRepoSearch]
  H --> Q[(TanStack Query cache<br/>sessionStorage)]
  Q --> C[lib/github.ts]
  C --> GH[(api.github.com)]
  P --> A[lib/analytics.ts · compare.ts<br/>insights.ts · repoBuddy.ts]
  P --> S[(Zustand<br/>auth token · recents · rate limit)]
  S -. token .-> C
  G[AuthGate] --> P
  G <--> F[api/auth.ts<br/>Better Auth]
  F <--> GO[(github.com OAuth)]
  C -. rate-limit headers .-> S
```

## Folder structure
```
api/
  auth.ts            # Vercel function: Better Auth handler for /api/auth/* (GitHub OAuth, cookie sessions); sessionLogin()
  leaderboard.ts     # Vercel function: GET board, POST rank check for the signed-in user
  card.ts            # Vercel function: SVG rank card for GitHub READMEs
middleware.ts        # Vercel routing middleware: per-page link previews for preview bots (shareMeta.ts)
db/
  migrations/        # idempotent SQL for Neon Postgres (leaderboard tables)
src/
  App.tsx            # landing, /signin, or AuthGate + AppShell + route switch
  main.tsx           # providers (Query persister), theme bootstrap
  server/            # imported by api/: relative imports need .js extensions (native ESM on Vercel); leaderboard rules (limits, blocks), Pulse scoring, titles and tiered badges, shared icon shapes (icons.ts), badge patch art (patch.ts), SVG card and its PNG (cardPng.ts, fonts/), GitHub GraphQL stats, stores (Neon, in-memory); used by api/ and tests
  pages/             # Landing (/), SignIn (/signin), Leaderboard (/leaderboard), Docs (/docs), Home (/app), MyProfile (/me), Dashboard (analyze), ComparisonView, RepoBuddy, RepoCompare, Programs, Contributions, NotFound
  components/        # UI pieces (AuthGate, UserMenu, AppShell top bar + icon rail, BrandMark, EmptyState, tools list, ProfileCard, HeroBoard (landing live top 3), MovingRibbon (scrolling curved ribbon), leaderboard/ (Medal, RankingGuide), charts, dialogs…)
    reactbits/       #   vendored React Bits sources (TS + CSS): Aurora, CountUp, LogoLoop, RotatingText, ShinyText, SpotlightCard, StarBorder, TiltedCard, GradientText
    repo/            #   Repo Buddy: RepoSearchBar, RepoReport, RepoDiscover, RepoResultCard
  hooks/             # useDocumentTheme (live <html> theme), useGithubProfile, useRepoInsights, useTheme, useDocumentTitle, useExportableAvatarSrc
  lib/               # framework-free, unit-tested logic
    github.ts        #   API client, pagination, typed errors, username parsing
    validatorCache.ts #  GitHub responses by URL with their ETag, for conditional requests
    githubScheduler.ts # request dedupe, concurrency cap, one retry on the burst limit
    analytics.ts     #   totals, score, tiers, persona, languages, timeline, audit
    compare.ts       #   comparison metrics + winners
    insights.ts      #   achievements, language overlap, radar axes
    repoBuddy.ts     #   repo activity / PR / issue stats, beginner score, discovery query
    programs.ts      #   GSoC, GSSoC, CNCF… as GitHub search scopes; programsForRepo()
    repoCompare.ts   #   side-by-side rows, row winners, recommendation
    contributions.ts #   program credits per PR, summary, CV Markdown
    stats.ts         #   shared maths (median)
    collaboration.ts #   issue & PR outcomes, rates, median times, monthly trend
    issueFilters.ts  #   difficulty / age / comments / linked-PR filters → search qualifiers
    authClient.ts    #   Better Auth client, signInWithGithub(), signOut()
    router.ts        #   parse/build routes, navigate(), useRoute(), safeNextPath()
    navClick.ts      #   in-app navigation for real <a href> links
    search.ts        #   "user or owner/repo" → route (app home search)
    format.ts        #   number/date/size formatting
    queryClient.ts   #   TanStack Query config + persister
    types.ts         #   GitHub API types (trimmed)
  stores/            # Zustand: auth (GitHub token, in memory only), rate limit, recents
  utils/exportPdf.ts # DOM → canvas → multi-page A4 PDF
  styles/            # tokens, base, shell, search (page header), home (+ empty state), landing, profile, compare, repo, feedback, export, polish (cross-page rules), playful (design v4 theme overrides, loaded last)
  test/              # Vitest setup and fixtures
```

## Key flows
### Sign-in
```mermaid
sequenceDiagram
  participant B as Browser (AuthGate)
  participant F as api/auth.ts (Better Auth)
  participant G as github.com
  B->>F: GET /api/auth/get-session
  F-->>B: null (not signed in) → sign-in screen
  B->>F: POST /api/auth/sign-in/social {provider: github}
  F-->>B: authorize URL + state cookie
  B->>G: authorize (read:user, user:email)
  G-->>F: /api/auth/callback/github?code
  F->>G: exchange code for access token, fetch profile
  F-->>B: session + account cookies (encrypted), redirect to the page asked for
  B->>F: POST /api/auth/get-access-token
  F-->>B: GitHub access token → kept in memory (Zustand), used for api.github.com
```
Every route except `/` and `/signin` renders inside `AuthGate`. Errors from GitHub send the user to `/signin?error=…`. Sign-out clears the cookies, the in-memory token, the query cache and sessionStorage.


### Leaderboard
```mermaid
sequenceDiagram
  participant B as Browser (/leaderboard)
  participant F as api/leaderboard.ts
  participant A as Better Auth (cookie)
  participant DB as Neon Postgres
  participant G as api.github.com
  B->>F: GET /api/leaderboard?limit=50 (every 20 s, CDN-cached 10 s)
  F->>DB: all entries (raw activity)
  F->>F: Pulse, league, level + title, join order, tiered badges, rank (src/server/scoring.ts)
  B->>F: POST /api/leaderboard (session cookie + Bearer GitHub token)
  F->>A: sessionLogin(cookie) → login
  F->>DB: IP blocked? IP 10-min/24-h counters, then per-login 24-h counter
  F->>G: GraphQL contributions, last 12 months (user's token)
  F->>DB: upsert activity, read all, rank
  F-->>B: { entry, total, previousRank, checksLeft }
```
Visitors type their username and press "Check rank"; signed-out visitors are sent to GitHub sign-in, and a session-storage flag makes the check run automatically after the redirect back to `/leaderboard`. Rules live in `src/server/leaderboard.ts` ([D-017](./Decisions.md#d-017--live-leaderboard-on-neon-postgres)); scoring and ranking are in `src/server/scoring.ts` ([D-018](./Decisions.md#d-018--activity-ranking-for-the-leaderboard)); schema in [Database](./Database.md); endpoints in [API](./API.md).

### Loading a profile
```mermaid
sequenceDiagram
  participant Page
  participant Query as TanStack Query
  participant Client as lib/github.ts
  participant GH as api.github.com
  Page->>Query: useGithubProfile("octocat")
  alt cached (≤10 min fresh, ≤1 h persisted)
    Query-->>Page: data
  else
    Query->>Client: fetchProfile()
    Client->>GH: GET /users/octocat
    Client->>GH: GET /users/octocat/repos?page=1..n (parallel, ≤5 pages)
    GH-->>Client: JSON + x-ratelimit-* headers
    Client-->>Query: slimmed { user, repos, reposTruncated }
    Query-->>Page: data
  end
  Page->>Page: analytics.ts derives score, tier, persona, audit…
```

Errors are `GitHubApiError` with a `kind` (`not_found`, `rate_limited`, `unauthorized`, `network`, `invalid`, `unknown`). `not_found`, `rate_limited`, `unauthorized` and `invalid` are never retried; `ErrorState` renders a specific message (with reset time for rate limits).

`request()` sends every GET through `lib/githubScheduler.ts`. Identical concurrent requests (same URL, token and ETag) share one network call, and it is cancelled only when every caller has aborted. At most 5 requests are in flight; the rest queue. A secondary (burst) limit that comes with `Retry-After` is retried once after at most 10 s, holding its slot so queued requests back off too. The primary limit is never retried, and React Query never retries `rate_limited`, so retries don't stack. The scheduler keeps nothing after a request settles.

When a signed-in user asks for the same URL again, `request()` sends the ETag of the last response (`lib/validatorCache.ts`, in memory and sessionStorage). If GitHub answers 304, the remembered response is used and the request doesn't count against the rate limit.

### Repo Buddy
```mermaid
sequenceDiagram
  participant Page as RepoBuddy page
  participant Client as lib/github.ts
  participant GH as api.github.com
  Page->>Client: fetchRepoInsights(owner, repo)
  Client->>GH: GET /repos/{o}/{r}
  par optional parts (failures → null)
    Client->>GH: /languages · /contributors · /commits (100)
    Client->>GH: /pulls?state=closed (50) · /issues?state=open (100)
    Client->>GH: /labels → /issues?labels=<beginner label> (≤3)
    Client->>GH: /community/profile · /releases
  end
  Client-->>Page: RepoInsights (cached 1 h like profiles)
  Page->>Page: repoBuddy.assessRepo() → score, verdict, checks, warnings
```
About 9–12 core requests per repository. Discovery uses `GET /search/repositories` with `good-first-issues:>=3` / `help-wanted-issues:>=3`, a star range and a `pushed:>=` window. Search has its own limit (10/min anonymous) and does not update the header's rate-limit pill.

### Repo comparison
`/repo-compare/:o1/:r1/:o2/:r2` loads both repos through `useRepoInsights` (each cached on its own, so a later single report is free), runs `assessRepo` on each, and `lib/repoCompare.ts` builds aligned rows. Each row says whether higher or lower is better; stars and size are context only. The recommendation goes to the higher beginner score when the gap is ≥ 5 points, otherwise to the side ahead on more rows, then to the one with more unclaimed beginner issues.

### Programs & organizations
GSoC, GSSoC, CNCF and the others have no browser-friendly API, so each program in `lib/programs.ts` is a pair of GitHub search scopes ([D-010](./Decisions.md#d-010--programs-as-github-search-scopes)):

| Program | Projects (`/search/repositories`) | Issues (`/search/issues`) |
|---|---|---|
| GSoC | `topic:gsoc` | `label:gsoc,…` (+ past mentoring orgs as chips) |
| GSSoC | `topic:gssoc` | `label:gssoc,gssoc24,gssoc25,gssoc-ext…` |
| CNCF | `org:` for 18 graduated/incubating projects | beginner labels in the same orgs |
| Hacktoberfest | `topic:hacktoberfest` | `label:hacktoberfest` |
| Apache, Mozilla, Python | `org:apache` / `org:mozilla` / `org:python org:pypa` | beginner labels in those orgs |
| First-timers | `topic:first-timers-only` | `label:"first-timers-only",…` |
| Any organization (`/programs/org/:login`) | `org:<login>` | beginner labels in that org |

Issue queries add `is:open no:assignee archived:false`, newest first. Filters (`lib/issueFilters.ts`) append qualifiers server-side: difficulty labels (`label:` OR lists), `created:>=`, `comments:0` / `comments:<=n`, `-linked:pr`, and sort by created / updated / fewest comments; repo queries require a push in the last 180 days, sorted by stars. A program view costs two searches. GitHub's secondary (burst) limit is reported as `rate_limited` with a "wait a minute" message. Repo reports show "Part of" badges from `programsForRepo()` (topics or owner org).

### Routing
`useRoute()` subscribes to `popstate` via `useSyncExternalStore`. `navigate()` pushes a new history entry. Hosting needs an SPA fallback: `public/_redirects` (Netlify) and `vercel.json` (Vercel). Legacy `/?user=x` and `/?compare=a,b` links are understood too. `/` is the public landing page (rendered without the app shell); `/app` is the app home.

### PDF export
`ExportPdfButton` captures the `.pdf-capture-root` element. A `.pdf-capture-active` class forces a 1200 px print layout; html2canvas (fallback: html-to-image) renders it; jsPDF slices the canvas into A4 pages with a header band and page numbers. Avatars are converted to data URLs first (`useExportableAvatarSrc`) so the canvas isn't tainted.

## Custom algorithms

### Developer score
```
points = stars × 2 + forks + followers + original (non-fork) repos × 3
normalizedScore = Math.round(100 * (1 - Math.exp(-Math.log10(1 + points) / 2.2)))
```
Implemented once in `scoreBreakdown()` and `normalizedScore()` in `src/lib/analytics.ts`, and used by both analyzer and comparison ([D-006](./Decisions.md#d-006--one-developer-score-everywhere)). Raw points are shown underneath the `0–100` headline score and determine tiers:

| Tier | Score above |
|---|---|
| OSS Legend | 1000 |
| Elite Developer | 500 |
| Rising Star | 200 |
| Active Contributor | 50 |
| GitHub Enthusiast | — |

### Persona
From the most common primary language across repos: Frontend Architect (JS/TS/HTML/CSS/Vue/Svelte), Systems Architect (Go/Rust/C/C++/Java/C#/Zig), Data Scientist / AI Dev (Python/R/Julia/Jupyter), Backend Specialist (PHP/Ruby/Elixir/Scala), Mobile Developer (Swift/Kotlin/Dart/Obj-C), DevOps Engineer (Shell/PowerShell/Dockerfile/HCL/Nix), otherwise "`<Language>` Developer".

### Beginner-friendliness score (Repo Buddy)
Out of 100, see [D-009](./Decisions.md#d-009--repo-buddy-scoring-heuristic):

| Check | Max | Full marks when |
|---|---|---|
| Activity | 25 | last commit ≤ 7 days ago |
| Maintainers | 20 | ≥ 60 % of recent PRs merged, median merge ≤ 3 days, ≥ 3 merges from outsiders |
| Newcomer issues | 20 | ≥ 5 unassigned issues with a beginner label |
| Contributor docs | 20 | README, CONTRIBUTING, licence, code of conduct, issue + PR templates |
| Community | 15 | ≥ 10 active authors in 90 days, ≥ 50 contributors |

Verdicts: ≥ 75 great first project, ≥ 55 good fit, ≥ 35 possible with patience, otherwise not ideal. Archived or disabled repos are always "not ideal". Warnings (no licence, very popular, huge codebase, unanswered issues, fork) are shown separately and don't change the score.

### Repository health
Average of four rates: original (not a fork), described, licensed, has a homepage.

## External services
| Service | Purpose | Config |
|---|---|---|
| api.github.com | All profile, repository and search data | signed-in user's OAuth token (memory only) |
| github.com OAuth | Sign-in | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` |
| ghchart.rshah.org | Contribution calendar image | none |
| Neon Postgres | Leaderboard entries, rate-limit counters, IP blocks | `DATABASE_URL` |

## Security notes
- Sign-in is compulsory for the app (`/app` and every tool); the landing page and `/signin` are public.
- OAuth scopes are `read:user` and `user:email`: no repository access, no write access.
- Sessions and the GitHub account (including its access token) live in cookies encrypted with `BETTER_AUTH_SECRET` (JWE, 1-week max age); there is no database. OAuth state is checked with a signed cookie.
- In the browser the access token is held in memory only: never in localStorage, and excluded from the persisted query cache (`meta.persist: false`). It is sent only as an `Authorization` header to `api.github.com`.
- The `?next=` redirect after sign-in only accepts same-site paths (`safeNextPath`).
- Secrets are server-only env vars; `.env` is git-ignored and `.env.example` holds names only.
- Leaderboard: reading is public; a rank check needs a GitHub session and always ranks the signed-in account (`sessionLogin`), never a typed username. The server reads activity from GitHub with the user's own token (Bearer header, checked against the session, never stored) and computes the score itself. Limits: 3 checks per account per 24 h; more than 10 checks in 10 min or 30 in 24 h from one IP blocks it for 24 h (blocked IPs can still read). IPs are stored only as `sha256(LEADERBOARD_SALT + ip)`. Organizations can't join (GraphQL `user` doesn't resolve them). All SQL is parameterised.

### HTTP security headers

Vercel applies the following security headers to all routes through the `/(.*)` headers rule:
- `Content-Security-Policy` restricts scripts to the same origin, permits inline styles required by the application's React components, and allows the external GitHub API, contribution API, and GitHub avatar hosts used by the application. It does not allow `unsafe-eval`.
- `Strict-Transport-Security` enables HTTPS-only access with a one-year max age and `includeSubDomains`.
- `X-Content-Type-Options: nosniff` prevents MIME-type sniffing.
- `Referrer-Policy: strict-origin-when-cross-origin` limits referrer information sent to other origins.
- `Permissions-Policy` disables camera, microphone, and geolocation access.
- The CSP also restricts framing with `frame-ancestors 'none'`, limits form submissions to the same origin and GitHub, and blocks plugin content with `object-src 'none'`.

When changing external resources or browser integrations, review the CSP directives and update the allowlist only for required origins. Keep `unsafe-eval` disallowed.

### My contributions
`/contributions/:user` calls `fetchContributions`: a search for `is:pr author:X -user:X is:merged` (latest 100), a count of open PRs, and one repository search with `repo:` qualifiers for metadata (stars, language, topics) of the top 20 repos. `lib/contributions.ts` credits each PR to programs ([D-011](./Decisions.md#d-011--infer-program-credits-from-labels-topics-and-organizations)) and builds the summary and Markdown export.

### Issue & PR analytics
The profile page's "Issues & pull requests" panel calls `fetchCollaboration`: one search for the PRs a user opened, one for their issues (latest 100 each) and one count of PRs they reviewed for others. If a page doesn't hold everything, two one-item searches per kind get exact open and merged/completed counts, so a profile costs 3 to 7 search requests. `lib/collaboration.ts` derives the rest: totals and rates are exact, while median times, outside projects and the monthly chart use the latest 100 items, and the panel says so. Months that sample doesn't fully cover are left out of the chart. Organizations are skipped because they can't open PRs or issues.

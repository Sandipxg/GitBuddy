# Decisions

<<<<<<< HEAD
## D-029 — Weekly and monthly leaderboard boards
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The live leaderboard (D-018) ranked developers only over the last 12 months. Active contributors who just had a big week or month had to compete against a full year of accumulated history, and newcomers had no fast feedback loop.
- **Decision:**
  - **Three periods (`week`, `month`, `year`):** `GET /api/leaderboard` accepts an optional `period` query parameter (default `year`, `400 invalid_period` on invalid values), composable with `league`. `year` stays unchanged.
  - **One GraphQL request:** `src/server/githubStats.ts` uses aliased `contributionsCollection` fields (`year`, `month`, `week`) in the existing single GraphQL request. `year` keeps `contributionCalendar.weeks`, from which 7-day and 30-day `activeDays` and `longestStreak` are sliced; `month` and `week` fetch only the aggregate totals (`commits`, `prs`, `reviews`, `repos`, `totalContributions`).
  - **Period Pulse (`src/server/scoring.ts`):** Same 6 parts, weights summing to 100, and `value / (value + half)` curve, with scaled `half` targets per period and `activeDays` for Regularity on `week`/`month`. `level`, `title`, `joinOrder`, and the 9 non-rank badge families (D-022, D-023) stay based on 12-month / global stats; the `rank` badge family ("Top of the board") reflects the rank on the active tab.
  - **Additive migration (`db/migrations/005_leaderboard_periods.sql`):** Adds flat nullable `week_*` and `month_*` stat and score columns plus partial rank indexes `(week_score desc, first_checked_at asc)` and `(month_score desc, first_checked_at asc)`. Unlike 002 and 003, migration 005 does **not** wipe `leaderboard_entries` because existing rows already hold valid 12-month Pulse data; they remain ranked on `year` immediately and join `week`/`month` on their next rank check.
  - **Staleness window on read:** `week` only includes entries refreshed within the last 7 days; `month` only includes entries refreshed within the last 30 days, so old snapshots do not linger at the top of shorter boards.
- **Alternatives considered:** slicing only `contributionCalendar` daily counts (loses PRs, commits, reviews, and repos, weakening D-018's anti-farming balance); storing `jsonb` blobs (less consistent with migrations 001–003 and harder to index cleanly); wiping `leaderboard_entries` on migration (unnecessary data loss for existing yearly entries).
- **Consequences:** Existing `year` rows and `/api/card` stay fully compatible with zero downtime; users see their `week`/`month` rank as soon as they refresh.
=======
## D-029 — Badge history: each tier stored once, with its first date
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Badges are worked out from the latest activity, so nothing knew when one was earned, a rank check couldn't say what was new, and lapsed badges disappeared without a trace (#209).
- **Decision:** A `badge_awards` table keeps every tier a user has earned, with the date of the rank check that first saw it. `checkRank` compares the earned tiers with the saved ones, saves the rest and returns the new ones. Without a saved history, the tiers from the previous check (or all of them on a first check) are saved without a date and not announced, because nobody knows when they were earned. Lapsed tiers stay on My Profile in colour, without a tile.
- **Alternatives considered:** dating existing badges on the first check after launch (wrong dates, and everyone would see all their badges announced); treating every user without saved badges as a first check (someone's first badge would never be announced).
- **Consequences:** Dates are those of rank checks, not of the activity itself. `GET /api/leaderboard` makes one extra query when `user` is passed, none per row. If the table is missing or fails, checks and the board still work with `awards: null`, and My Profile keeps the history it already shows.
>>>>>>> upstream/Contributors-branch

## D-028 — Card customization stored on the server
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The owner wanted users to customize their card (colours, which badges) from a small Customize window.
- **Decision:** Settings live in a `card_prefs` table (one JSON row per login, validated by `parseCardPrefs`), so the README card and link previews follow them, not just the page. `renderCard` takes the settings; the Customize window renders the real card in the browser with the same function for a live preview, then saves with `POST /api/card` (session cookie, own card only, must be on the board). A link's `?theme=` still wins over the saved theme.
- **Alternatives considered:** settings in the URL (README links would need editing after every change); browser-only settings (wouldn't reach the README or previews).
- **Consequences:** README cards update within the CDN cache time (30 minutes).

## D-027 — Card previews as server-rendered PNGs
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The owner wanted shared cards to show the card as the link preview, before anyone opens the link, while the card page itself stays behind sign-in. Preview images must be PNG or JPEG.
- **Decision:** `/api/card?format=png` renders the existing card SVG with `@resvg/resvg-js` and five Onest weights bundled in `src/server/fonts` (no system fonts on Vercel). Shares point at `/card/:login` (signed in). For preview bots, `middleware.ts` serves that page's meta with the PNG as `og:image` and a large Twitter card.
- **Alternatives considered:** `@vercel/og` (would mean redrawing the card in JSX); a headless browser (slow, heavy); a public card page (the owner wants sign-in).
- **Consequences:** One native dependency in the card function. PNGs are cached like the SVG (30 minutes).

## D-026 — My Profile page and a redesigned rank card
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The owner wanted the signed-in sidebar to lead to the user's own profile (badges and a shareable card) instead of the public leaderboard, the big rank card moved off the leaderboard, and a better card.
- **Decision:** `/me` (behind sign-in) shows the card, rank, Pulse breakdown, level and all badges, and can re-check the rank. The card is the server-rendered SVG from `/api/card`, redesigned as a "player card", so what you see is exactly what you share, download as PNG (drawn to a canvas in the browser) or embed in a README. The leaderboard keeps a one-line "you" strip linking to My Profile.
- **Alternatives considered:** a separate HTML card on the page (would drift from the README card); generating PNGs on the server (needs an image library in the function).
- **Consequences:** The command palette's first tool is now My Profile; the leaderboard stays in the public nav and links from My Profile.

## D-025 — Link previews through routing middleware, only for preview bots
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Shared links all previewed as the generic "GitBuddy" page, because the app is a single page with one index.html.
- **Decision:** A Vercel routing middleware (`middleware.ts`) runs on `/analyze`, `/compare`, `/contributions` and `/repo` links. Only when the user agent is a link-preview bot does it return index.html with that page's title, description and the GitHub avatar as image. People get the untouched static page.
- **Alternatives considered:** server-rendering every page (a framework change); calling the GitHub API for richer previews (rate limits, slower); generated preview images (more moving parts).
- **Consequences:** Preview text names the user or repo from the URL only, no live numbers. The logic is pure and unit-tested (`src/server/shareMeta.ts`).

## D-024 — Remove team dashboards; programs show only live work
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The owner asked to remove the team dashboard (added by a contributor in #189), the "Star on GitHub" sidebar link and the "API requests left" pill, and to fix Programs. Programs searched GSSoC's 2024/2025 labels (2026 issues use `gssoc26`), listed issues nobody had touched in a year, and showed topic-tagged "awesome lists" with no beginner issues as projects. SWoC, which GitBuddy is part of, was missing.
- **Decision:** Remove `/team` and its components (keeping the general improvements that came with it: the profile query helper, `MAX_REPOS`, and the session cache dropping its oldest entries when full). Sidebar top group: Home, Leaderboard, My contributions. Programs: add SWoC first; update GSSoC and GSoC labels; only issues updated in the last six months; for topic-based programs (GSoC, GSSoC, Hacktoberfest, First-timers) only projects with open good first issues.
- **Alternatives considered:** keep team dashboards behind a link (owner wanted it gone); a hand-curated list of program repositories (goes stale every season).
- **Consequences:** `/team` links now show Not found. Program issue counts are smaller but live.

## D-023 — Embroidered patch badges and a Legendary tier
- **Update (2026-12-28):** the Legendary shimmer now runs only on hover; a board full of always-animating patches with SVG blur filters made the page lag.
- **Date:** 2026-12-28
- **Status:** Accepted (replaces the round medals of D-022; badge families stay)
- **Context:** The owner wanted better badge art. Out of twelve proposals on the design canvas (pins, picture medals, photo medals, pixel, stickers, crests, buddies, stamps, polaroids, coins, patches, neon) they picked **C5, embroidered patches**, and asked that bronze look normal, silver good, gold better and a legendary tier feel special.
- **Decision:**
  - Every badge is an embroidered patch: a circle, rounded square or octagon per family, twill fabric in the family colour, a stitched border and the icon as thread.
  - Bronze: plain copper border. Silver: satin silver border with a sheen and an outlined icon. Gold: gold satin border, gold-thread icon and two embroidered stars. **Legendary (new tier 4):** midnight velvet with sparkles, a slowly turning rainbow border, a glowing gold icon, a crown star and a "LEGEND" ribbon at 40 px and up. The shimmer is CSS inside the SVG and stops under `prefers-reduced-motion`.
  - Legendary thresholds are rare on purpose (for example #1 on the board, 250 PRs, a 200-day streak, active every week of the year).
  - One function, `patchSvg` in `src/server/patch.ts`, draws the art for both the app and the README card.
- **Alternatives considered:** the other eleven canvas proposals; photo (avatar) medals, which repeat the same face on every badge.
- **Consequences:** `BadgeTier` is now 1–4. The old `.bm` medal CSS is gone. Number 1 on the board now shows "Number 1" (Legendary) instead of "Podium".

## D-022 — Ranking v2: tiered icon badges, titles and a guide
- **Date:** 2026-12-28
- **Status:** Accepted (replaces the badge list in D-018; Pulse and leagues are unchanged)
- **Context:** With 90 people on the board after the SWoC launch, the owner said badge names were hard to understand and showed as plain text, and asked for a better ranking ecosystem with titles and a guide.
- **Decision:**
  - Ten badge families with up to three tiers (Bronze, Silver, Gold), each drawn as a medal with a Lucide icon. Names say what they mean ("30-day streak", "25 PRs", "Top 10") instead of nicknames ("Marathon", "PR Pro"). Thresholds come from the real board's spread.
  - New badges: Founding 100 (first 100 to join, by join order) and tiered "Top of the board" (top 25/10/3).
  - Level titles from Newcomer to Legend.
  - Your card shows the Pulse breakdown, the gap to the next league, level progress and progress to every next badge tier.
  - A "How ranking works" guide on the leaderboard page.
  - Icon shapes live in one module (`src/server/icons.ts`) used by both React and the server-rendered README card, so they always match.
- **Alternatives considered:** keep single-tier badges with a tooltip guide only (still text, no sense of progress); emoji badges (look different on every platform and in GitHub's image proxy); changing the Pulse formula too (would reshuffle everyone's rank mid-SWoC).
- **Consequences:** Badge objects gain `tier` and `icon`; entries gain `title` and `joinOrder`. Old badge ids are gone, but badges are computed on read, so no data migration.

## D-021 — Vercel Web Analytics
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** The owner wanted to know how many people use GitBuddy. The only data was the leaderboard table, which counts people who checked their rank, not visitors.
- **Decision:** Enable Web Analytics on the Vercel project and mount `<Analytics />` from `@vercel/analytics/react` once in `main.tsx`. It records page views and visitors, follows client-side route changes, sets no cookies and only sends data from production.
- **Alternatives considered:** PostHog (more features, but another account, a cookie banner question and a bigger script); counting in our own database (more code for less insight).
- **Consequences:** One small dependency. Numbers start from this deploy; earlier traffic can't be recovered. The FAQ mentions anonymous page-view counting.

## D-020 — Design v4: playful light-first theme
- **Date:** 2026-12-28
- **Status:** Accepted (supersedes the look of D-014; layout and shell stay)
- **Context:** The owner wanted a theme with more character, like game-inspired developer sites, and picked option P1 on the theme canvas: a dotted paper background, chunky headline, hand-written notes, a curved ribbon, stickers and a flat live leaderboard card (no 3D).
- **Decision:** Keep the existing token system and override it from one new stylesheet, `src/styles/playful.css`, loaded last. Light becomes the default. Fonts: Onest (body), Tektur (display), Caveat Brush (notes), Doto (LED numbers). Palette orange #ff5a1f / blue #2449e0 / ink #141418. The landing hero is rebuilt around the leaderboard (`HeroBoard`) and a curved SVG `textPath` ribbon; the tilted product preview and Aurora hero are removed.
- **Alternatives considered:** Rewriting every stylesheet (much larger diff for the same result); a 3D leaderboard podium (rejected by the owner); a straight CSS ribbon (looked flat; the curve needs SVG).
- **Consequences:** Four new font packages, Inter and Plus Jakarta Sans removed. Hard-coded violets in page CSS, charts, the PDF/README card and sign-in were switched to orange/blue. Users who chose dark keep it.

## D-019 — GitBuddy Bot on GitHub Actions
- **Date:** 2026-12-18
- **Status:** Accepted
- **Context:** The owner wants the repository maintained automatically: PR reviews with suggestions, merging, triage, assignments, and a new contributor issue every other day.
- **Decision:** A set of GitHub Actions workflows (`bot-*.yml`) instead of a hosted GitHub App. Claude (`anthropics/claude-code-action`) does the judgement work with read-only tools and writes JSON; small tested scripts in `.github/bot/` validate it and act. Auto-merge needs green checks plus a maintainer approval, or a bot approval of the latest commit on a small PR that touches no protected paths.
- **Alternatives considered:** A hosted GitHub App (needs a server and keys); letting Claude call the GitHub API directly (larger prompt-injection surface on `pull_request_target`).
- **Consequences:** No infrastructure; uses the existing `CLAUDE_CODE_OAUTH_TOKEN` secret. Rules are tuned in `.github/bot/config.json`. See docs/Bot.md.

## D-018 — GitBuddy Pulse, leagues and badges
- **Date:** 2026-12-18
- **Status:** Accepted (replaces the scoring part of D-017)
- **Context:** D-017 ranked by the profile popularity score (stars, forks, followers), which rewards fame rather than work. The owner asked for GitBuddy's own activity ranking with achievements and badges, and a rank card users can put in their GitHub profile README.
- **Decision:**
  - **Pulse (0–100)** from the last 12 months: regularity, pull requests, commits, reviews, repositories and longest streak. Each part saturates (`value / (value + half)`), so early progress counts most and nothing can be farmed. Six **leagues** (Spark → Supernova), a **level** from contributions, and 11 **badges**. Details in [Database → Ranking](./Database.md#ranking-gitbuddy-pulse).
  - Stats come from one GraphQL `contributionsCollection` request with the **signed-in user's own token**, sent by the browser as a Bearer header and never stored. The server checks `viewer.login` matches the session, so users can only rank themselves.
  - Store raw activity; compute Pulse, rank and badges on read (rank badges change as others join).
  - **README card:** `GET /api/card` renders an SVG server-side with the avatar inlined, cached for 30 minutes.
- **Alternatives considered:** keep the popularity score (rewards fame); lifetime totals (favour old accounts and need a request per year); percentile-based scores (a score that moves when strangers join is confusing on a README card); a PNG card (needs a rendering library in the function; SVG is text and sharp at any size).
- **Consequences:** Migrations 002 and 003 changed the stored columns and cleared the board. Reading the board loads every row; fine for thousands of entries, precompute beyond that.

## D-019 — Keep the GitHub login in the session; account picker on sign-in
- **Date:** 2026-12-18
- **Status:** Accepted
- **Context:** Users reported "Check rank does nothing" and "sign-out doesn't work". The `login` user field had `input: false`; Better Auth 1.7 then drops the value mapped from the GitHub profile, so every session had no login. The leaderboard treated signed-in users as signed out: GitHub bounced them straight back, so nothing seemed to happen. And after signing out, GitHub silently signed the same account back in.
- **Decision:**
  - Drop `input: false` from `login` and disable `/update-user` instead, so the login is kept from the GitHub profile and nobody can edit it.
  - Ask GitHub for `prompt=select_account`, so signing in after signing out shows GitHub's account picker.
  - The leaderboard trusts the GitHub token, not the session, for identity: the client sends the username, and the server checks it against the token's `viewer`. Sessions created before the fix (no login) still work.
- **Alternatives considered:** keep `input: false` and look the login up from GitHub on every request (an extra API call per check); force everyone to sign in again (the token check makes that unnecessary).
- **Consequences:** Regression test in `src/test/authSession.test.ts` runs the real sign-in flow with GitHub faked. The app's menu shows "Analyze my profile" again once users sign in afresh.

## D-017 — Live leaderboard on Neon Postgres
- **Date:** 2026-12-18
- **Status:** Accepted
- **Context:** The owner wants a public, live leaderboard on its own page (`/leaderboard`, in the top navbar): users check their rank, get placed on the board, re-checks update the rank, and rows link to GitHub profiles. Checking requires GitHub sign-in (so people rank themselves); each account may check 3 times a day; spammers' IPs are blocked for 24 h. The app had no server storage (D-013).
- **Decision:**
  - **Storage:** Neon Postgres (the owner's default database), project `gitbuddy` in `aws-us-east-1` next to the Vercel functions, accessed with `@neondatabase/serverless` over HTTP. Three tables: entries, fixed-window counters, IP blocks (see [Database](./Database.md)).
  - **Server-side scoring:** the function reads the GitHub login from the Better Auth session cookie and computes the score itself, so the board can't be faked (scoring rules: D-018).
  - **Spam:** blocks and per-IP limits run before any GitHub call; IPs are stored as salted hashes.
  - **Live:** the page polls every 20 s; GET is CDN-cached for 10 s.
- **Alternatives considered:** Upstash Redis (sorted sets fit leaderboards, but it adds a second vendor; Postgres handles this load with one index); Orchid ORM (the default ORM, but three small tables and five queries don't justify the setup in serverless functions; revisit if the schema grows); typed usernames without sign-in (anyone could add anyone; the owner chose sign-in); WebSockets for "live" (Vercel functions don't hold connections; 20 s polling is enough).
- **Consequences:** The app now has a database and migrations (`db/migrations/`). Production needs `DATABASE_URL`; local dev works without it (in-memory).

## D-016 — Rename the product to GitBuddy
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** "GitHub Profile Analyzer" described only the first feature; the app now also checks repositories, lists program issues and tracks contributions. A name built on "GitHub" also reads like an official GitHub product.
- **Decision:** Call the product **GitBuddy** in the UI, page titles, PDF reports, the OAuth app name, the README and docs. The wordmark is "Git" plus "Buddy" in the brand violet. Feature names stay (Repo Buddy, Programs, My contributions).
- **Alternatives considered:** Keep the old name (too narrow); rename the GitHub repository and Vercel domain at the same time (owner's call; links and stars carry over, but it is a separate step).
- **Consequences:** The owner renamed the repository to `Sandipxg/GitBuddy` and moved production to https://gitbuddy-project.vercel.app (GitHub redirects the old repo URLs). localStorage keys (`gpa-*`) are unchanged, so user settings keep working. Past changelog and progress entries keep the old name.

## D-015 — React Bits components, vendored as source
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** The owner asked to use [React Bits](https://reactbits.dev) components wherever they fit. React Bits ships components as source through a shadcn registry (`/r/<Name>-<JS|TS>-<CSS|TW>.json`), not as an npm package.
- **Decision:** Copy the TS + CSS variants into `src/components/reactbits/` unchanged, and wire them in through our tokens: Aurora (landing hero, sign-in), Rotating Text, Shiny Text, Logo Loop, Tilted Card, Spotlight Card, Star Border and Count Up. WebGL (Aurora) is lazy-loaded. Switch from `framer-motion` to `motion`, which React Bits needs, so only one copy ships.
- **Alternatives considered:** Tailwind variants (the app uses plain CSS); rewriting the components to pass our strict lint rules (harder to update from upstream); purely decorative ones such as cursor effects (distracting in a data tool).
- **Consequences:** Main bundle +~25 KB gzip; the motion chunk shrank (one copy instead of two). Lint exceptions are scoped to the vendored folder. React Bits' licence (MIT + Commons Clause) allows use in this free, open-source app but not reselling the components themselves.

## D-014 — Design v3 from the owner's mock-up
- **Date:** 2026-12-16
- **Status:** Accepted (supersedes the look of [D-012](#d-012--design-v2-zinc--emerald-sidebar-shell-geist-lucide); its structure stays)
- **Context:** The owner wasn't satisfied with design v2 or with three alternative directions drawn on a canvas, and supplied a mock-up of all eight screens made with an image model.
- **Decision:** Follow the mock-up: indigo-navy surfaces with violet glow, violet brand, cyan second colour, Inter + a Satoshi-like display face (Plus Jakarta Sans), a full-width top bar over an icon rail, a two-column landing hero with a black GitHub button, achievement hexagons, brand-palette charts.
- **Alternatives considered:** Satoshi itself (not on npm; would mean vendoring font files from Fontshare); GitHub's logo as the brand mark, as drawn in the mock-up (implies an official GitHub product).
- **Consequences:** Restyle through tokens plus targeted component changes; page structure, data and tests unchanged. Language charts no longer use GitHub's per-language colours.

## D-013 — Compulsory GitHub sign-in with Better Auth, no database
- **Date:** 2026-12-15
- **Status:** Accepted (replaces the optional personal token from T-006)
- **Context:** The owner wants every user to sign in with GitHub before using the app. Anonymous use also shares GitHub's 60 requests/hour per IP, which a single analysis can exhaust.
- **Decision:** Better Auth with the GitHub social provider, running as one Vercel function (`api/auth.ts`). No database: sessions use Better Auth's cookie cache (JWE) and the account, including the GitHub access token, is stored in an encrypted cookie (`account.storeAccountCookie`). The client fetches the token with `getAccessToken` and keeps it in memory to call `api.github.com` directly. The landing page stays public; everything else is behind `AuthGate`.
- **Alternatives considered:** Hand-rolled OAuth code exchange (against our rule: never hand-roll auth); Better Auth with Postgres (a database just for sessions is extra cost and ops for no feature that needs it yet); proxying every GitHub call through the server (more latency and function cost, and the token never needs to leave the user's own browser session anyway); keeping the optional pasted token (doesn't meet "compulsory sign-in").
- **Consequences:** The app needs a GitHub OAuth App and three env vars, and a host that runs functions (Vercel; static-only hosts no longer work). Each user gets their own 5,000 requests/hour. No server-side session revocation list: signing out clears cookies; revoking the app on GitHub invalidates the token. Adding a database later (saved searches, watchlists) only needs a Better Auth adapter.

## D-012 — Design v2: zinc + emerald, sidebar shell, Geist, Lucide
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** The UI looked like a GitHub clone (GitHub blues and greys, a top nav that was running out of room with six tools). The goal is a production-grade product look and a public landing page.
- **Decision:** Neutral zinc surfaces with a single emerald brand accent (a nod to contribution squares), Geist and Geist Mono self-hosted with Fontsource, Lucide icons, and an app shell with a grouped sidebar and breadcrumb top bar. The marketing page lives at `/` and the app home moves to `/app`.
- **Alternatives considered:** Keep the top nav (too crowded at six tools, and worse on mobile); Tailwind + shadcn/ui (a rewrite of ~4,500 lines of working CSS for the same result); Google Fonts (an extra third-party request on every visit).
- **Consequences:** Two new dependencies (`lucide-react`, `@fontsource-variable/geist*`). Existing pages pick up the look through tokens and the shared `.hero` page header; page internals are polished page by page.

## D-011 — Infer program credits from labels, topics and organizations
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** "Which programs does this PR count toward?" has no public API: Hacktoberfest and GSSoC keep their leaderboards on their own sites, behind logins or without CORS.
- **Decision:** Infer credits on the client from data GitHub search already returns. Hacktoberfest: opened in October with a `hacktoberfest*` label or repo topic. GSSoC: a `gssoc*` label (year from its digits) or repo topic. CNCF, Apache, Mozilla, Python: the repository's organization (reusing `programsForRepo`).
- **Alternatives considered:** Scraping program dashboards (no CORS, breaks often); asking users to tag PRs by hand (tedious).
- **Consequences:** Credits are an estimate; the page says the official dashboards have the final word. Only the latest 100 merged PRs are classified (search page size).

## D-010 — Programs as GitHub search scopes
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** Users want GSoC, GSSoC, CNCF and other programs' projects in Repo Buddy. None of them offers a public API that a browser can call (CORS), and the app has no backend.
- **Decision:** Describe each program as GitHub searches (topics, issue labels, organizations) in `src/lib/programs.ts`. Link the official sites, which stay the source of truth for dates and the current participant list. GSoC organizations are shown as past participants only, and are never used to claim that a repo is "part of GSoC".
- **Alternatives considered:**
  - Scraping official sites: no CORS, breaks often.
  - A build-time snapshot of program data: goes stale.
  - A backend proxy: out of scope (see Aim).
- **Consequences:** Coverage depends on maintainers tagging repos and issues. Adding a program means adding one object and a test. Searches share GitHub's small search limit, so each view uses exactly two.

## D-009 — Repo Buddy scoring heuristic
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** Repo Buddy has to tell a beginner whether a repository is a good first contribution, client-side, within the anonymous limit of 60 requests an hour.
- **Decision:** A transparent 100-point score from five checks (activity, maintainer response, newcomer issues, contributor docs, community), computed from small samples: latest 100 commits, last 50 closed PRs, latest 100 open issues, plus issues under the repo's own beginner labels (found via `/labels`). Each check shows its points and the reason. Archived or disabled repos are capped. Optional data failing (empty repo, huge repo) leaves that part empty instead of failing the report.
- **Alternatives considered:** GitHub's `/stats/*` endpoints (often return 202 while computing, so unreliable for a first view); search API for issue counts (separate 10/min limit, slower); an opaque ML-style score (not explainable).
- **Consequences:** About 9–12 requests per repo. Numbers are samples, so the UI labels them ("last 50 closed PRs", "100+ commits"). Weights live in `src/lib/repoBuddy.ts` and are covered by tests.

## D-008 — Hand-written CSS design system instead of Tailwind
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** The UI needed a full restyle. Tailwind + shadcn/ui are suggested (not confirmed) preferences.
- **Decision:** Rewrite the stylesheets as plain CSS on design tokens, keeping the existing class names. The PDF capture relies on specific class names and `!important` print overrides, and the app is small.
- **Alternatives considered:** Tailwind + shadcn/ui: a much bigger diff touching every component, and the PDF capture rules would need rework.
- **Consequences:** No new build tooling. Revisit if the component count grows a lot.

## D-007 — Tiny in-house router
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** Navigation was a `mode` state variable, so nothing was linkable and the browser back button left the app.
- **Decision:** A ~60-line router (`src/lib/router.ts`) on the History API with `useSyncExternalStore`. Three routes don't justify React Router / TanStack Router.
- **Alternatives considered:** React Router (≈15 kB, more API than needed); hash routing (uglier share links).
- **Consequences:** Hosts need an SPA fallback (`public/_redirects`, `vercel.json`). If routes grow (nested layouts, loaders), switch to TanStack Router.

## D-006 — One developer score everywhere
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** The analyzer used `stars×2 + forks + followers + original×3`; the comparison used `stars + forks + watchers`. The same person got two different scores.
- **Decision:** Keep the analyzer formula (it rewards original work and reach) and use it in both places via `scoreBreakdown()` in `src/lib/analytics.ts`. Tiers come from the same score; the old separate Beginner/Advanced/Expert labels were dropped.
- **Consequences:** Comparison scores change for existing users; the UI shows the breakdown so the number is explainable.

## D-005 — Repository pagination capped at 500
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** Unauthenticated users get 60 requests/hour. Very large accounts would burn many requests.
- **Decision:** Fetch at most 5 pages × 100 repos, sorted by most recently updated, in parallel. Show a note when an account has more.
- **Alternatives considered:** Fetch everything (expensive for orgs/bots); fetch one page (wrong totals).

## D-004 — TanStack Query for server data, Zustand for client state
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** Each component fetched with `useEffect`, with no caching or deduplication; the comparison refetched profiles the analyzer already had.
- **Decision:** TanStack Query owns GitHub data (cache persisted to `sessionStorage`, no retries for 404/401/rate-limit). Zustand holds client state (settings/token, latest rate-limit headers), following the personal stack preferences.
- **Consequences:** Two small dependencies; navigation back to a profile is instant and costs no API calls.

## D-001 — Adopt TypeScript incrementally
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** The codebase is plain JS/JSX. Preferred stack is TypeScript with `strict` mode.
- **Decision:** Enable TypeScript with `strict: true` and `allowJs: true`, so files can be converted one at a time. New files are `.ts`/`.tsx`.
- **Alternatives considered:** Big-bang rewrite — risky and hard to review in one PR.
- **Consequences:** A short period of mixed JS/TS; `tsc -b` runs in CI.

## D-002 — Keep npm (not pnpm) for now
- **Date:** 2026-12-15
- **Status:** Accepted
- **Context:** pnpm is a suggested (not confirmed) preference; the repo already ships a `package-lock.json` and the Netlify deploy uses npm.
- **Decision:** Stay on npm to avoid churn in lockfile and deploy config.
- **Consequences:** Can switch later in a dedicated PR if pnpm is confirmed.

## D-003 — Vitest + Testing Library, GitHub Actions CI
- **Date:** 2026-12-15
- **Status:** Accepted
- **Decision:** Vitest (jsdom) for unit/component tests; one CI job runs lint → typecheck → test → build on every PR and on `main`.

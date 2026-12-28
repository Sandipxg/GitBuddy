# GitBuddy

Analyse any public GitHub profile, put two developers side by side, ask **Repo Buddy** whether a repository is a good first open-source contribution, find unclaimed beginner issues from GSoC, GSSoC, CNCF and Hacktoberfest, and **climb the live leaderboard** with your GitBuddy Pulse. Built with React 19, TypeScript, TanStack Query and Better Auth (sign in with GitHub).

**[Live demo](https://gitbuddy-project.vercel.app)** · **[Good first issues](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)** · **[Contributing guide](CONTRIBUTING.md)**

[![CI](https://github.com/Sandipxg/GitBuddy/actions/workflows/ci.yml/badge.svg)](https://github.com/Sandipxg/GitBuddy/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black&style=flat-square)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-rolldown-646CFF?logo=vite&logoColor=white&style=flat-square)](https://vitejs.dev)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)
[![Good first issues](https://img.shields.io/github/issues/Sandipxg/GitBuddy/good%20first%20issue?label=good%20first%20issues&color=7057ff&style=flat-square)](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
[![Hacktoberfest](https://img.shields.io/badge/Hacktoberfest-friendly-ff7518?style=flat-square)](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3Ahacktoberfest)
[![GSSoC](https://img.shields.io/badge/GSSoC-open%20for%20contributors-e91e63?style=flat-square)](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3Agssoc)
[![SWoC27](https://img.shields.io/badge/SWoC-Season%207-1d9bf0?style=flat-square)](docs/SWOC.md)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square)](CONTRIBUTING.md)

> **New to open source? [Start here](https://github.com/Sandipxg/GitBuddy/issues/67).** Every issue is labelled by difficulty (`difficulty: easy`, `medium`, `hard`) and area, with the files to look at and a checklist. Pick a [good first issue](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22), comment to get it assigned, and follow [CONTRIBUTING.md](CONTRIBUTING.md). You can run the app without setting up GitHub sign-in.

---

## Demo

[![Watch the GitBuddy demo (20 seconds)](./public/media/gitbuddy-demo.jpg)](https://gitbuddy-project.vercel.app/#demo)

▶️ **[Watch the 20-second demo](https://gitbuddy-project.vercel.app/#demo)** · [Download the MP4](./public/media/gitbuddy-demo.mp4)

## Preview

### Landing page
![Landing page: "Climb the board" hero with the live top 3](./public/screenshots/landing.png)

### Live leaderboard
![Leaderboard: top 50 by GitBuddy Pulse, leagues, your rank card and badges](./public/screenshots/leaderboard.png)

### App home
![App home: one search box for users or repositories, and every tool](./public/screenshots/homepage.png)

### Profile analysis
<table width="100%">
  <tr>
    <td width="50%"><img src="./public/screenshots/profile_analysis_01.png" alt="Profile overview, score and stats" /></td>
    <td width="50%"><img src="./public/screenshots/profile_analysis_02.png" alt="Languages, project timeline and repository quality audit" /></td>
  </tr>
</table>

### Comparison
<table width="100%">
  <tr>
    <td width="50%"><img src="./public/screenshots/profile_compare.png" alt="Head-to-head scoreboard" /></td>
    <td width="50%"><img src="./public/screenshots/profile_compare_insights.png" alt="Skill-shape radar and language overlap" /></td>
  </tr>
</table>

### Repo Buddy
<table width="100%">
  <tr>
    <td width="50%"><img src="./public/screenshots/repo_buddy_report.png" alt="Repo Buddy beginner-friendliness verdict" /></td>
    <td width="50%"><img src="./public/screenshots/repo_buddy_discover.png" alt="Find projects to contribute to" /></td>
  </tr>
</table>

### Programs & organizations
![GSSoC program page with open beginner issues](./public/screenshots/programs.png)

---

## Features

**Profile analyzer** (`/analyze/:user`)
- **Developer score and tier.** Raw points = stars × 2 + forks + followers + original repos × 3, mapped onto a log-scaled `0–100` headline score (`normalizedScore`). The page shows both numbers, the point breakdown, and your progress to the next tier.
- **Highlights.** Achievements earned from real data (Mega star, Influencer, Polyglot, Veteran, On fire, and others) plus your top three original repositories.
- **Charts.**
  - Language mix (donut chart and bars).
  - Repositories created per year.
  - Contribution heat-map.
- **Repository audit.** Originality, README/description coverage, licences, live homepages and a health score.
- **Repository list.**
  - Search, sort, filter by language, and hide forks.
  - Topic, licence and archived tags.
- **Export.** A multi-page A4 PDF report, a JSON download of the analysed data, and a shareable link.

**Comparison** (`/compare/:a/:b`)
- **Scoreboard.** Ten head-to-head metrics with winners and an overall tally.
- **Skill-shape radar.** Six axes: popularity, community, output, activity, breadth and quality.
- **Language overlap.** Shared languages side by side, with a similarity score.
- **Export.** PDF export and a shareable link.

**Repo Buddy** (`/repo/:owner/:name`)
- **Repository analytics.**
  - Stars, contributors, 12-week commit activity, latest release.
  - Pull-request merge rate and median time to merge.
  - Languages and top contributors.
- **Beginner-friendliness verdict.** A score out of 100 from five explained checks:
  - Activity.
  - Maintainer responsiveness.
  - Newcomer issues.
  - Contributor docs.
  - Community size.

  Warnings cover no licence, very popular projects, huge codebases and forks.
- **Beginner issues.** Open issues under the project's own beginner labels, unassigned first.
- **Your first contribution.** Step-by-step guide with links to the contributing guide, the issues and the fork page.
- **Discover projects** (`/repo`). Active repositories with good-first or help-wanted issues, filtered by language, topic, size and recency.
- **Compare two repos** (`/repo-compare/…`): a recommendation with reasons, both verdicts, the beginner checks and twelve metrics side by side.
- **My contributions** (`/contributions/:user`): merged PRs to other people's projects, which programs they count toward (GSSoC, Hacktoberfest, CNCF…), and a Markdown export for a CV.
- **Links from profiles.** Every original repo in the profile analyzer has a "Repo Buddy →" link.

**Live leaderboard** (`/leaderboard`, no app sign-up needed to view)
- **Where do you rank?** Type your GitHub username and press **Check rank** (you'll confirm it's you with GitHub sign-in). GitBuddy scores the last 12 months of your contributions as a **Pulse** out of 100 and places you on the board with a league (Spark to Supernova), a level with a title (Newcomer to Legend) and badges. Check again to update your rank.
- **Badges you can see:** ten embroidered patch badges (pull requests, streaks, commits, reviews, top of the board, Founding 100 and more) in four tiers: Bronze, Silver, Gold and a glowing **Legendary** (it shimmers when you hover it). Your card shows how far you are from the next tier.
- **Your card:** next to the board, your rank, a Pulse breakdown (which of the six parts earn your points), the gap to the next league, your title and level progress, and every badge with its progress, plus a ready-made snippet that puts the card in your GitHub profile README.
- **How ranking works:** the [Docs page](https://gitbuddy-project.vercel.app/docs) explains Pulse, leagues, titles and every badge tier.
- **Live:** refreshes every 20 seconds; every row links to that developer's GitHub profile.
- **Fair:** the server computes every score, each account can check 3 times a day, and spamming networks are blocked for 24 hours.

**Programs & organizations** (`/programs`)
- **Programs:** GSoC, GSSoC, CNCF, Hacktoberfest, Apache, Mozilla, Python and first-timers-only. Each shows open unassigned beginner issues and active projects, with links to the official site.
- **Issue filters:**
  - Difficulty (easy / medium / hard), age, comment count and "no linked PR yet".
  - One-click presets such as "Fresh, unclaimed & easy".
- **Any GitHub organization:** `/programs/org/kubernetes` lists that org's beginner issues and projects.
- **"Part of" badges:** repo reports show which programs a repo belongs to (e.g. CNCF, GSSoC).

**App**
- **Real URLs.** Back and forward work, and every view has a shareable link.
- **Recent searches.**
  - Search accepts profile URLs and @handles.
  - Press `/` to focus the search box.
- **Sign in with GitHub.** Read-only access (public profile and email). Your own 5,000 GitHub API requests an hour, with a live indicator of what's left. No database: the session lives in an encrypted cookie.
- **Caching.** Responses are cached for an hour (TanStack Query, persisted to sessionStorage), and up to 500 repos are loaded per user.
- **Themes and layout.** A playful light-first theme (dotted paper background, chunky Tektur headings, Onest body text, Caveat Brush hand-written notes, orange / blue / ink palette, flat cards with a pressed bottom edge) plus a matching dark theme, all on design tokens and responsive down to 360 px.

---

## Stack

| Layer | Tool |
|---|---|
| UI | React 19, TypeScript (strict), Vite (rolldown) |
| Server data | TanStack Query (+ sessionStorage persister) |
| Client state | Zustand (settings, recents, rate limit) |
| Charts / motion | Recharts, Motion, [React Bits](https://reactbits.dev) components |
| PDF | html2canvas, html-to-image, jsPDF |
| Quality | Vitest + Testing Library, typescript-eslint, GitHub Actions CI |

```mermaid
flowchart LR
  UI[Pages & components] --> H[useGithubProfile]
  H --> Q[TanStack Query cache]
  Q --> C[lib/github.ts]
  C --> GH[(GitHub REST API)]
  UI --> L[lib/analytics · compare · insights · repoBuddy]
```

More detail: [docs/Architecture.md](docs/Architecture.md).

---

## Getting started

Requires Node 22 (see `.nvmrc`).

```bash
git clone https://github.com/Sandipxg/GitBuddy.git
cd GitBuddy
npm install
npm run dev        # http://localhost:5173
```

Open `/app` and click **Continue without signing in (development only)** to work on the UI without any setup. For real GitHub sign-in, copy `.env.example` to `.env` and follow [docs/Setup.md](docs/Setup.md).

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run check` | Lint, typecheck, run the tests and build (same as CI) |
| `npm test` | Vitest unit and component tests |
| `npm run build` | Typecheck and build to `dist/` |

---

## Documentation

All docs live in [`/docs`](docs/README.md):
- [Aim](docs/Aim.md)
- [Context and design system](docs/Context.md)
- [Architecture](docs/Architecture.md)
- [Tasks](docs/Tasks.md)
- [Decisions](docs/Decisions.md)
- [Progress](docs/Progress.md)
- [Setup](docs/Setup.md)
- [Roadmap](docs/Roadmap.md)

## Contributing

Contributions of every size are welcome: bug fixes, features, docs, tests and design. Read [CONTRIBUTING.md](CONTRIBUTING.md), then pick an issue:

| Start with | Link |
|---|---|
| Beginner-friendly | [good first issue](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) |
| Moderate | [difficulty: medium](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22difficulty%3A+medium%22) |
| Bigger challenges | [help wanted](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) |
| Performance | [performance](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3Aperformance) |
| Social Winter of Code (SWoC27) | [SWoC27](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3ASWoC27) · [guide](docs/SWOC.md) |
| Hacktoberfest / GSSoC | [hacktoberfest](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3Ahacktoberfest) · [gssoc](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3Agssoc) |

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

### Contributors

Thanks to everyone who has contributed!

<a href="https://github.com/Sandipxg/GitBuddy/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Sandipxg/GitBuddy" alt="Contributors" />
</a>

## Limitations

- **Sign-in setup.** The app needs a GitHub OAuth App and three environment variables (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `BETTER_AUTH_SECRET`). See [Setup](docs/Setup.md).
- **Repo cap.** Only the first 500 repositories of a user are loaded; the UI says when the list is truncated.
- **Contribution heat-map.** It comes from a third-party image service, so it is missing if that service is unreachable.

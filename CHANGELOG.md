# Changelog

All notable changes to this project. Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added
- Issue & pull request analytics on the profile page: merge and resolution rates, typical time to merge, reviews given, outside projects and a monthly trend. (#5)
- Badge history: a rank check announces new badges, and My Profile shows when each badge was earned, including ones that have lapsed. (#209)

### Removed
- Team dashboard (`/team`), the "Star on GitHub" sidebar link and the "API requests left" pill in the top bar.

### Changed
- Renamed the project to **GitBuddy**, now at https://gitbuddy-project.vercel.app.
- Labelled sidebar: every page shows its name, grouped under Profiles and Open source.
- The interface scales with screen size, so large monitors no longer look zoomed out.

## [2.0.0] - 2026-12-16

The first release of GitHub Analyzer as a full open-source toolkit. It grew from a profile analyzer into four tools for developers, recruiters and first-time contributors, with a completely new look.

**Try it:** https://gitbuddy-project.vercel.app

### ✨ Highlights

#### 🧭 Repo Buddy (new)
Paste any repository and get a beginner-friendliness score out of 100, with the reasons behind it: activity, how maintainers handle pull requests, open beginner issues, contributor docs and community health. Compare two repos side by side and get a recommendation. (#21, #24)

#### 🎓 Programs & organizations (new)
Unclaimed beginner issues and active projects from **GSoC, GSSoC, CNCF, Hacktoberfest, Apache, Mozilla, Python** and any GitHub organization. Filter by difficulty, age, comments and linked PRs. (#22, #23)

#### 🏅 My contributions (new)
Your merged pull requests to other people's projects, which programs they count toward (Hacktoberfest, GSSoC, CNCF…), and a one-click Markdown export for your CV. (#25)

#### 🎨 A whole new design
- An indigo and violet theme with dark and light modes.
- A new app layout (top bar and icon sidebar) and a landing page.
- Animated touches from [React Bits](https://reactbits.dev): Aurora background, rotating headline, spotlight cards, count-up numbers.

(#18, #26, #27, #29)

#### 🔐 Sign in with GitHub
Read-only sign-in (public profile and email) gives everyone their own 5,000 GitHub API requests an hour. There's no database: your session lives in an encrypted cookie. (#28)

#### 📊 Better profile analysis
- Typed data layer with caching and pagination up to 500 repositories.
- One shared scoring model for analysis and comparison.
- Achievements, top repositories, skill-shape radar and language overlap.
- Shareable URLs, PDF and JSON export.

(#15, #16, #19)

### 🛠 Under the hood
- TypeScript (strict), Vitest (150 tests), GitHub Actions CI. (#14)
- React 19, TanStack Query, Zustand, Better Auth, Motion, Recharts, Lucide.
- Docs for architecture, decisions, setup and the design system live in `/docs`.

### 💜 First community contributions
Thank you to our first contributor, **@Kadafimuamar**:
- #61: issue and pull request templates
- #62: "Open issues + PRs" label fix
- #63: page metadata moved from Netlify to Vercel

### 🙌 Want to contribute?
There are open issues for every level, including [good first issues](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) with the exact files to change. You don't need any setup to run the app locally. Start with [CONTRIBUTING.md](https://github.com/Sandipxg/GitBuddy/blob/main/CONTRIBUTING.md).

## [1.0.0]

The original GitHub Profile Analyzer & Comparer: profile analysis, two-profile comparison and PDF export.

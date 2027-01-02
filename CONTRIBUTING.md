# Contributing to GitBuddy

Thanks for helping out! This project welcomes first-time contributors, so you don't need to be an expert. This guide covers picking an issue, running the app and opening a pull request.

## 1. Pick an issue

1. Browse the open issues. Good places to start:
   - [`good first issue`](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22): small, well-scoped, with the files to look at
   - [`difficulty: medium`](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22difficulty%3A+medium%22) once you've done one
   - [`help wanted`](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) for bigger challenges
2. **Comment `/assign` on the issue** (or just ask to work on it). [GitBuddy Bot](docs/Bot.md) assigns you automatically if it's free. This avoids two people doing the same work.
3. Once assigned, you have **7 days** to open a pull request (a draft is fine). If you need more time, say so in the issue. Issues with no activity after 7 days may be reassigned.
4. You can be assigned **up to 3 issues at a time**. Finish or `/unassign` one before asking for another.
5. Have an idea that isn't an issue yet? Open a feature request first, so we can agree on it before you write code.

**Social Winter of Code (SWoC) Season 7:** GitBuddy is a selected project. Issues labelled [`SWoC27`](https://github.com/Sandipxg/GitBuddy/issues?q=is%3Aissue+is%3Aopen+label%3ASWoC27) count when merged between 1 January and 30 March 2027, scored `Easy` +20, `Medium` +30, `Hard` +40. Read the [SWoC guide](docs/SWOC.md) before you start.

Issues labelled `hacktoberfest` count for [Hacktoberfest](https://hacktoberfest.com) in October, and `gssoc` issues are open to [GirlScript Summer of Code](https://gssoc.girlscript.tech) participants.

## 2. Run the app locally

Requires **Node 22** (see `.nvmrc`).

```bash
# 1. Fork the repo on GitHub, then:
git clone https://github.com/YOUR_USERNAME/GitBuddy.git
cd GitBuddy
git checkout Contributors-branch
npm install
npm run dev
```

> **All contributions go into the `Contributors-branch` branch**, not `main`. `main` is the deployment branch and only the maintainer updates it. Base your branches on `Contributors-branch` and open pull requests against it. A pull request opened against `main` is moved there automatically.

Open http://localhost:5173.

**You don't need to set up GitHub sign-in to contribute.** Go to http://localhost:5173/app and click **Continue without signing in (development only)**. The app then uses the public GitHub API without a token (60 requests an hour), which is enough for most UI work.

Need real sign-in (for example, to work on auth or to get 5,000 requests an hour)? Copy `.env.example` to `.env` and follow [docs/Setup.md](docs/Setup.md) to create a GitHub OAuth App.

## 3. Where things live

| Folder | What's in it |
|---|---|
| `src/pages/` | One component per page (Landing, Dashboard, RepoBuddy, Programs…) |
| `src/components/` | UI pieces; `components/reactbits/` holds vendored [React Bits](https://reactbits.dev) components (keep them as published) |
| `src/lib/` | Framework-free logic with unit tests: GitHub client, scoring, Repo Buddy, programs |
| `src/styles/` | Plain CSS; colours, spacing and fonts come from `tokens.css` |
| `api/auth.ts` | The only server code: GitHub sign-in with Better Auth |
| `docs/` | Architecture, decisions, design system and setup |

Read [docs/Architecture.md](docs/Architecture.md) for the big picture and [docs/Context.md](docs/Context.md) for the design system.

## 4. Coding conventions

- **TypeScript** with `strict` mode for every new file (`.ts` / `.tsx`).
- **Formatting:** 2 spaces, double quotes, semicolons, matching the existing code.
- **Styling:** plain CSS using the design tokens, e.g. `var(--brand)`, `var(--surface)`, `var(--text-muted)`. Don't hardcode colours, so light and dark mode both work.
- **Icons:** [Lucide](https://lucide.dev) (`lucide-react`), not emoji.
- **State:** TanStack Query for GitHub data, Zustand for UI state.
- **Tests:** logic in `src/lib` ships with a Vitest test next to it (`*.test.ts`).
- **Accessibility:** real `<button>`/`<a>` elements, `aria-label` on icon-only buttons, keyboard-friendly.

## 5. Before you open a pull request

Run the same checks as CI:

```bash
npm run check   # lint, typecheck, tests, production build
```

Then:

1. Create a branch off `Contributors-branch`: `git checkout -b fix/short-description origin/Contributors-branch`.
2. Use [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `docs:`, `test:`, `perf:`, `refactor:`, `style:`, e.g. `fix(profile): label open issues and PRs`.
3. Keep the pull request focused on one issue, and write `Closes #123` in the description.
4. Fill in the PR template: what changed, why, **before/after screenshots** for anything visual, and the test checklist.
5. Open the pull request against **`Contributors-branch`** (the "base" dropdown on GitHub).
6. If your branch falls behind `Contributors-branch`, rebase or merge `Contributors-branch` in and resolve conflicts.

## 6. Review

- [GitBuddy Bot](docs/Bot.md) reviews every pull request within minutes and leaves suggestions inline. You can apply a suggestion with one click.
- A maintainer aims to review within **48 hours**. Small, approved PRs with passing checks are merged automatically.
- You may be asked for changes; that's normal and part of the process. Push more commits to the same branch.
- Pull requests from forks show a failing Vercel check ("Authorization required to deploy") until a maintainer approves the preview. You don't need to fix that.
- Once merged, you'll appear in the README's contributor list. 🎉

## 7. Getting help

Stuck? Ask in the issue you're working on. Questions are welcome, and asking early saves time.

Found a security problem? Please don't open a public issue: report it privately as described in [SECURITY.md](SECURITY.md).

By contributing you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

# Setup

## Requirements
- Node 20+ (CI uses the version in `.nvmrc`), npm

## Run locally
```bash
npm install
cp .env.example .env   # fill in the values (see below)
npm run dev
```
Open http://localhost:5173. Without the auth variables the app still starts, but `/app` shows "Sign-in isn't set up". In dev mode that screen has a **Continue without signing in** button, so you can work on the UI without an OAuth app (unauthenticated GitHub API: 60 requests an hour).

`npm run dev` and `npm run preview` both serve `/api/auth/*` from `api/auth.ts` through a small Vite plugin, so sign-in works locally the same way as on Vercel.

## Environment variables
Server-side only (read by `api/auth.ts`, never bundled into the browser). Names only here; real values go in `.env` locally and in Vercel → Project → Settings → Environment Variables.

| Name | Purpose | Where to get it |
|---|---|---|
| `GITHUB_CLIENT_ID` | GitHub OAuth App client ID | GitHub → Settings → Developer settings → OAuth Apps |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App client secret | same page, "Generate a new client secret" |
| `BETTER_AUTH_SECRET` | Encrypts the session and account cookies | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Optional public origin (e.g. `http://localhost:5173`) | defaults to `https://$VERCEL_PROJECT_PRODUCTION_URL` on Vercel |

If any of the first three is missing, `/api/auth/*` answers `503 AUTH_NOT_CONFIGURED` and the app shows a setup notice instead of the sign-in button.

Leaderboard (`api/leaderboard.ts`):

| Name | Purpose | Where to get it |
|---|---|---|
| `DATABASE_URL` | Neon Postgres pooled connection string | Neon console → project `gitbuddy` → Connect (already set on Vercel → Production) |
| `LEADERBOARD_SALT` | Optional. Salt for hashing visitor IPs (falls back to `BETTER_AUTH_SECRET`) | `openssl rand -base64 32` |
| `GITHUB_TOKEN` | Development only. Lets `npm run dev` rank a typed username without sign-in (production uses each user's own token) | GitHub → Settings → Developer settings → fine-grained token, no permissions |
| `CRON_SECRET` | Authorizes the daily leaderboard snapshot endpoint | Generate a random secret, for example `openssl rand -base64 32` |

Without `DATABASE_URL`, `npm run dev` keeps the board in memory (and, with `GITHUB_TOKEN`, accepts a typed username without sign-in, for testing); production answers `503 not_configured`.

Vercel Cron calls `/api/cron/snapshot` daily at midnight UTC. Set the same `CRON_SECRET` in the Vercel project environment variables; the endpoint uses it to authorize snapshot creation and 60-day cleanup.

### Database migrations
SQL files in `db/migrations/` are idempotent; apply new ones in order to the Neon database (Neon console SQL editor, `psql "$DATABASE_URL" -f db/migrations/00X_*.sql`, or the Neon MCP `run_sql`). See [Database](./Database.md).

## GitHub OAuth App
Create one per environment (GitHub allows a single callback URL per app):

| Field | Local | Production |
|---|---|---|
| Homepage URL | `http://localhost:5173` | `https://<your-domain>` |
| Authorization callback URL | `http://localhost:5173/api/auth/callback/github` | `https://<your-domain>/api/auth/callback/github` |

Scopes are `read:user` and `user:email` (read-only); nothing to tick in the app settings.

## React Bits components
Components from [React Bits](https://reactbits.dev) live as source in `src/components/reactbits/<Name>/` (TypeScript + plain CSS variant). To add or update one, fetch its registry item and copy the `files[].content` into that folder:
```bash
curl -s https://reactbits.dev/r/<Name>-TS-CSS.json
```
(or `npx shadcn@latest add @react-bits/<Name>-TS-CSS` in a scratch project). Install any `dependencies` it lists. Keep the code as published; ESLint relaxes the React Compiler ref/purity rules for that folder only.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck (`tsc -b`) + production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint (JS + TS) |
| `npm run typecheck` | TypeScript project build, no emit |
| `npm test` | Vitest, single run |
| `npm run test:watch` | Vitest in watch mode |
| `npm run e2e` | Playwright Chromium smoke tests against `vite preview` |
| `npm run check` | Everything CI runs: lint, typecheck, test, build |

## End-to-end tests (Playwright)
Smoke tests in `e2e/` run against the built app (`vite preview`) with mocked `/api/auth/*` and `api.github.com` responses (no live network calls or OAuth secrets needed).

First-time browser setup:
```bash
npx playwright install chromium
```

Build and run the suite:
```bash
npm run build && npm run e2e
```

## CI
`.github/workflows/ci.yml` runs lint → typecheck → test → bot tests → build → Playwright E2E smoke tests (`--trace off`, Chromium) on every pull request and on pushes to `main`.

### Lighthouse CI
The workflow runs Lighthouse in a separate job so Lighthouse failures do not stop lint, typecheck, unit tests, bot tests, or Playwright E2E checks. The check job builds `dist/` for Playwright's preview server; Lighthouse installs the locked dependencies and makes its own production build to stay independent. Collection, assertion, or report upload errors fail the Lighthouse job, so this job is not guaranteed to pass when a budget or infrastructure check fails.

It audits `/` and `/signin` on desktop, with three runs per page and median aggregation. Performance fails below 60; 85 remains the target. Accessibility fails below 95, and JavaScript transfer fails above 250,000 bytes per route. A local audit of current `main` with Lighthouse 13.9.0 measured median Performance scores of 63 and 68, Accessibility scores of 96 and 100, and script transfer sizes of 192,321 and 197,594 bytes, respectively. The 60 Performance floor is set below the measured baseline so regressions can fail CI without making the current baseline fail.

Reports are uploaded as a private GitHub Actions artifact for seven days and linked from the job summary. The artifact is available to repository users who can access the workflow run.

For a local run, reports are saved in `lighthouse-reports/`:

```bash
npm ci
npm run build
npm run lighthouse
```

## Deploy
Vercel deploys `main` automatically: the Vite build in `dist/` plus one serverless function, `api/auth.ts`.
1. Create the production GitHub OAuth App (above).
2. Add `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `BETTER_AUTH_SECRET` to the Vercel project (Production, and Preview if wanted), then redeploy.
3. Open the site, click **Continue with GitHub**, and check you land in `/app`.

`vercel.json` rewrites `/api/auth/*` to the function and everything else (except assets) to `index.html`. A static-only host can't run the function, so sign-in won't work there. The production site is https://gitbuddy-project.vercel.app.

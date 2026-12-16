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
| `npm run check` | Everything CI runs: lint, typecheck, test, build |

## CI
`.github/workflows/ci.yml` runs lint → typecheck → test → build on every pull request and on pushes to `main`.

## Deploy
Vercel deploys `main` automatically: the Vite build in `dist/` plus one serverless function, `api/auth.ts`.
1. Create the production GitHub OAuth App (above).
2. Add `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `BETTER_AUTH_SECRET` to the Vercel project (Production, and Preview if wanted), then redeploy.
3. Open the site, click **Continue with GitHub**, and check you land in `/app`.

`vercel.json` rewrites `/api/auth/*` to the function and everything else (except assets) to `index.html`. A static-only host can't run the function, so sign-in won't work there. The production site is https://github-analyzer-eight-lemon.vercel.app.

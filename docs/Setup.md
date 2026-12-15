# Setup

## Requirements
- Node 20+ (CI uses the version in `.nvmrc`), npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:5173.

## Environment variables
None. The app talks to the public GitHub API from the browser. Users can optionally paste a GitHub token in **Settings** (stored in their own browser) to raise the rate limit from 60 to 5,000 requests/hour.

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
Static site: build with `npm run build` and publish `dist/`.
Routes like `/analyze/octocat` need an SPA fallback to `index.html`; it's already configured for Netlify (`public/_redirects`) and Vercel (`vercel.json`).

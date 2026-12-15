# Decisions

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

# Progress

## 2026-12-15
- Set up TypeScript (strict, `allowJs`), typed ESLint, Vitest + Testing Library, and a GitHub Actions CI workflow (T-001).
- Fixed existing lint errors; removed dead files (duplicate language utils, unused `StatCard`, `repoUtils`, Vite logo).
- Split vendor bundles (react / charts / motion) — no single chunk over 500 kB.
- Created `/docs` (moved `ARCHITECTURE.md` and `ROADMAP.md` into it).
- Next: typed analytics module with tests (T-002).

# Aim

## Problem
GitHub profiles show raw numbers but no interpretation. Recruiters, hiring managers and developers themselves want a quick, visual read of "what kind of developer is this and how active / impactful are they?" — and a fair way to compare two people.

## Goal
Type a username and, within seconds, get a shareable, exportable analysis of that developer — or a side-by-side comparison of two.

## Target users
- **Developers** — check their own profile, find gaps (docs, licences), share a report.
- **Recruiters / hiring managers** — quickly assess or compare candidates and export a PDF.
- **Students** — benchmark themselves against peers.

## Scope
### In scope (v1)
- [x] Single-profile analysis (score, persona, tier, stats, languages, timeline, repo audit, repo list)
- [x] Two-profile comparison
- [x] PDF export with preview / print
- [x] Light / dark theme
- [ ] Shareable URLs for analyses and comparisons
- [ ] Optional GitHub token for higher rate limits
- [ ] Caching + rate-limit aware error handling
- [ ] Recent searches

### Out of scope (for now)
- Backend / user accounts — not needed; everything runs client-side.
- Private repository analysis — would require OAuth and a backend.

## Definition of Done
- [ ] Any public profile analyzes correctly, including users with more than 100 repositories.
- [ ] Analyzer and comparison use the same score formula.
- [ ] Rate-limit errors show a clear message with reset time.
- [ ] CI (lint, typecheck, tests, build) is green on `main`.
- [ ] Docs are up to date.

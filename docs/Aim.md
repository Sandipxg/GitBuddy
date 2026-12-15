# Aim

## Problem
GitHub profiles and repositories show raw numbers but no interpretation. Recruiters, hiring managers and developers themselves want a quick, visual read of "what kind of developer is this and how active / impactful are they?" — and a fair way to compare two people. Newcomers to open source also struggle to tell whether a repository is a good place for a first contribution.

## Goal
Type a username and, within seconds, get a shareable, exportable analysis of that developer — or a side-by-side comparison of two. Type a repository and get its analytics plus an honest beginner-friendliness verdict.

## Target users
- **Developers** — check their own profile, find gaps (docs, licences), share a report.
- **Recruiters / hiring managers** — quickly assess or compare candidates and export a PDF.
- **Students** — benchmark themselves against peers.
- **First-time contributors** — find active, welcoming projects and know where to start (Repo Buddy).

## Scope
### In scope (v1)
- [x] Single-profile analysis (score, persona, tier, stats, languages, timeline, repo audit, repo list)
- [x] Two-profile comparison
- [x] PDF export with preview / print
- [x] Light / dark theme
- [x] Shareable URLs for analyses and comparisons
- [x] Compulsory sign-in with GitHub (read-only scopes); each user gets their own 5,000 requests/hour
- [x] Caching + rate-limit aware error handling
- [x] Recent searches
- [x] Repo Buddy: repository analytics, beginner-friendliness verdict, next steps, project discovery
- [x] Programs & organizations: GSoC, GSSoC, CNCF, Hacktoberfest and any GitHub org (issues + projects)

### Out of scope (for now)
- Stored user data (saved searches, watchlists) — sign-in exists, but there is no database yet.
- Private repository analysis — would need the `repo` scope; the app asks for read-only public access on purpose.

## Definition of Done
- [x] Any public profile analyzes correctly, including users with more than 100 repositories.
- [x] Analyzer and comparison use the same score formula.
- [x] Rate-limit errors show a clear message with reset time.
- [x] CI (lint, typecheck, tests, build) is green on `main`.
- [x] Docs are up to date.
- [x] Repo Buddy explains every point of its beginner score and never recommends archived repositories.

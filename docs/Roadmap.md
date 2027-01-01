# 🗺️ Product Roadmap

This roadmap outlines the planned enhancements and future directions for the **GitBuddy**.

---

## Phase 1: Performance & Rate Limit Shield (Short-Term)

* [x] **GitHub Personal Access Token (PAT) Support**: Add an optional settings input allowing users to provide a PAT. This upgrades their rate limits from 60 requests/hour to 5,000 requests/hour.
* [x] **Session Caching**: Cache fetched profiles and repository lists in `sessionStorage` or `localStorage` to prevent duplicate API queries upon returning to recently viewed profiles.
* [x] **Advanced Error Recovery**: Provide descriptive error screens when rate limits are hit, including countdown timers showing when the limit resets.

---

## Shipped extras

* [x] Achievements / highlights, top repositories, JSON export.
* [x] Comparison skill-shape radar and language overlap.
* [x] Design-system UI refresh with light/dark themes and mobile layouts.
* [x] **Repo Buddy**: repository analytics, beginner-friendliness verdict, first-contribution guide and project discovery.
* [x] **Live leaderboard**: ranks developers by GitBuddy Pulse, with leagues and badges.
* [x] **My Profile**: your Pulse breakdown and badge progress, plus a shareable rank card you can customize.
* [x] **Docs page**: how Pulse, leagues, titles and badges work.
* [x] **Command palette**: press Ctrl/⌘ K to jump to tools and recent searches.
* [x] **Profile issue & PR analytics**: merge and resolution rates, time to merge, reviews given and a monthly trend.

---

## Phase 2: Analytics Enrichment & Deep Diagnostics (Medium-Term)

* [ ] **Code Frequency Breakdown**: Expand the repository analyzer to evaluate commit frequencies and monthly coding intensity.
* [x] **Issue & PR Analytics**: Fetch and display metrics regarding public PR contributions, issue resolutions, and open-source collaboration metrics.
* [x] **Shareable Comparison URLs**: Encode compared usernames in URL query parameters (e.g. `/compare?u1=userA&u2=userB`) so users can share direct comparison results.

---

## Phase 3: Advanced Exporters & Team Features (Long-Term)

* [ ] **PDF Template Customization**: Introduce a PDF settings builder allowing users to choose print layouts (one-page resume style vs. multi-page report style).
* [ ] **Browser Extension**: Build a companion browser extension that adds a "GitBuddy" shortcut button directly to GitHub user profiles.

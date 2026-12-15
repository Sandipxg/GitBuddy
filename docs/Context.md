# Context

## Product context
- **Owner:** Sandip (open-source project)
- **Domain:** developer analytics on top of the public GitHub REST API
- **Key terms:**
  - **Developer score** — weighted sum of stars, forks, followers and original repos (see [Architecture](./Architecture.md#custom-algorithms)).
  - **Persona** — label derived from the dominant language (e.g. "Frontend Architect").
  - **Tier** — label derived from the score (e.g. "Rising Star").
  - **Repo audit** — share of repos that are original, described, licensed and have a homepage.
- **Constraints:** client-only, free hosting (Netlify), unauthenticated GitHub API = 60 requests / hour / IP.

## Design system
### Colours
Defined as CSS custom properties in `src/index.css` (`:root[data-theme="light" | "dark"]`). Accent blue and green follow GitHub's palette.
### Typography
- System UI font stack; headings bold, tight letter spacing.
### Motion
- Page transitions and card entrances via Framer Motion (~300–600 ms ease-out).
### Components & tone
- Hand-written CSS components (cards, badges, pills). Copy is short and friendly.

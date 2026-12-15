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
Tokens live in `src/styles/tokens.css`; dark is the default, `html[data-theme="light"]` overrides. Components only use tokens.

### Colours
| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #0b0f14 | #f6f8fa | Page background |
| `--surface` / `--surface-2` / `--surface-3` | #11161d / #161c25 / #1d2530 | #fff / #f6f8fa / #eef1f4 | Cards, insets, tracks |
| `--border` | #252d38 | #d8dee4 | Hairlines |
| `--text` / `--text-muted` / `--text-subtle` | #e6edf3 / #8d96a0 / #6b7480 | #1f2328 / #59636e / #818b98 | Copy |
| `--blue` (accent) | #4493f8 | #0969da | Links, primary buttons, developer 1 |
| `--green` | #3fb950 | #1a7f37 | Success, winner, developer 2 |
| `--amber`, `--red`, `--purple` | | | Warnings / leaders, errors / legend tier, persona |
| `--gradient-brand` | blue → purple → green | | Logo mark, hero accent, VS pill |

Tier colours: enthusiast = subtle grey, active = amber, rising = blue, elite = green, legend = red.

### Typography
- Inter (400–800), system fallback; monospace stack for formulas and keyboard hints.
- Headings 800 weight, tight letter-spacing (−0.02 to −0.035em). Numbers use `tabular-nums`.

### Spacing & layout
- Content max-width 1180 px; radii 8 / 12 / 18 / 24 px; cards are `--surface` with a 1 px border and a small shadow.
- Breakpoints: 960 px (score badge wraps), 760 px (single-column insights, nav row), 560 px (stacked hero).

### Motion
- 150–200 ms colour/border transitions; Framer Motion for page fades and home hero stagger; everything respects `prefers-reduced-motion`.

### Components & tone
- Hand-written CSS components (no UI library): buttons (`.btn--primary/--ghost`), chips, cards, pills, modal.
- Copy is short, plain and friendly; numbers are always explained (score breakdown, tooltips).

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
Design v2 (D-012). Tokens live in `src/styles/tokens.css`; dark is the default, `html[data-theme="light"]` overrides. Components only use tokens.

### Colours
| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #09090b | #fafafa | Page background |
| `--surface` / `--surface-2` / `--surface-3` | #111113 / #18181b / #212125 | #fff / #f4f4f5 / #e9e9ec | Cards, insets, tracks |
| `--border` / `--border-strong` | #25252a / #35353c | #e4e4e7 / #d4d4d8 | Hairlines |
| `--text` / `--text-muted` / `--text-subtle` | #f4f4f5 / #a1a1aa / #71717a | #09090b / #52525b / #8a8a93 | Copy |
| `--brand` (= `--accent`) | #34d399 (emerald) | #059669 | Primary buttons, active nav, links, charts |
| `--brand-contrast` | #03140d | #fff | Text on brand buttons |
| `--blue`, `--green`, `--amber`, `--red`, `--purple`, `--pink`, `--teal` | | | Data colours, tool tiles, states |
| `--ring` | brand at 28% | | Focus ring on inputs |

Tier colours: enthusiast = subtle grey, active = amber, rising = blue, elite = green, legend = red.

### Typography
- Geist Variable for text, Geist Mono Variable for eyebrows, labels, numbers in previews and code (self-hosted via `@fontsource-variable/*`).
- Headings weight 650 with tight tracking (−0.025 to −0.045em); body 15 px. Numbers use `tabular-nums`.

### Spacing & layout
- App shell: 248 px sidebar (grouped nav, API usage, settings/theme) and a sticky 56 px top bar with breadcrumbs. Below 960 px the sidebar becomes a drawer.
- Every page opens with a left-aligned page header (`.hero`: eyebrow, title, description, input, actions) above a hairline.
- Content max-width 1160 px; radii 6 / 10 / 14 / 20 px; cards are `--surface` with a 1 px border.
- Landing page (`/`, `lp-` classes) has its own top nav, hero with an HTML product preview, and 1160 px sections.

### Motion
- 150–200 ms colour/border transitions; Framer Motion for page fades and the landing hero stagger; everything respects `prefers-reduced-motion`.

### Components & tone
- Hand-written CSS components (no UI library): buttons (`.btn`, `--primary`, `--ghost`, `--sm`, `--lg`; `.pdf-export-btn` is the secondary style), chips, cards, pills, modal.
- Icons: Lucide (`lucide-react`); `GithubIcon` for the GitHub mark; `BrandMark` (3×3 contribution squares) is the logo.
- Copy is short, plain and friendly; numbers are always explained (score breakdown, tooltips).

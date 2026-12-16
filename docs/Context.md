# Context

## Product context
- **Owner:** Sandip (open-source project)
- **Domain:** developer analytics on top of the public GitHub REST API
- **Key terms:**
  - **Developer score** — weighted sum of stars, forks, followers and original repos (see [Architecture](./Architecture.md#custom-algorithms)).
  - **Persona** — label derived from the dominant language (e.g. "Frontend Architect").
  - **Tier** — label derived from the score (e.g. "Rising Star").
  - **Repo audit** — share of repos that are original, described, licensed and have a homepage.
- **Constraints:** free hosting (Vercel, one auth function), GitHub API = 5,000 requests / hour per signed-in user.

## Design system
Design v3 (D-014), based on the owner's approved mock-up (indigo-navy, violet, cyan). Tokens live in `src/styles/tokens.css`; dark is the default, `html[data-theme="light"]` overrides. Components only use tokens.

### Colours
| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #0a0b18 | #f6f5fb | Page background (plus a fixed violet/cyan `--page-glow`) |
| `--surface` / `--surface-2` / `--surface-3` | #12142a / #191c38 / #222647 | #fff / #f3f1fa / #e9e5f6 | Cards, insets, tracks |
| `--border` / `--border-strong` | #252a4a / #353b66 | #e5e2f0 / #d3cee6 | Hairlines |
| `--text` / `--text-muted` / `--text-subtle` | #eef0ff / #a6abcf / #858bb3 | #14142b / #565a78 / #6f7390 | Copy |
| `--brand` (= `--accent`) | #8b5cf6 (violet) | #7c3aed | Primary buttons, active rail item, links, charts |
| `--brand-text` | #b9a3ff | #6d28d9 | Violet text on dark/light surfaces (passes contrast) |
| `--cyan` | #22d3ee | #0891b2 | Second data colour |
| `--cream` | #f5ecd7 | #fbf6ea | Small highlights |
| `--side-a` / `--side-b` | violet / cyan | | The two sides of a comparison |
| `--blue`, `--green`, `--amber`, `--red`, `--purple`, `--pink`, `--teal` | | | States, tool tiles |
| `--ring` | brand at 35% | | Focus ring |

Charts use `SERIES_COLORS` (`components/chartStyles.ts`): violet, cyan, pink, amber, emerald, orange, blue, grey. Tier colours: enthusiast = subtle grey, active = amber, rising = blue, elite = green, legend = red (shown as the tier pill on the score card).

### Typography
- Inter Variable for text; Plus Jakarta Sans Variable (stand-in for the mock-up's Satoshi, which isn't on npm) for headings and big numbers; Geist Mono only for code. All self-hosted via `@fontsource-variable/*`.
- Headings weight 700 (landing hero 800), tracking −0.02 to −0.035em; body 15 px; numbers use `tabular-nums`. Small labels are sentence case, 12 px, muted (no uppercase mono).

### Scale
- The whole UI is sized in `rem` and the root font size grows with the screen: 16px (<1366px), 17px (≥1366), 18px (≥1600), 19px (≥2200). Text, buttons, cards, the top bar and the rail scale together, so large monitors don't look zoomed out. Hairlines, radii and shadows stay in px; media queries stay in px.
- Body text is 0.9375rem, buttons 0.875rem, and no label goes below 0.72rem. Lucide icons in buttons, chips, the rail and the top bar are sized with CSS so they scale with the text.
- PDF export temporarily resets the root to 16px, so reports look the same on every screen.

### Spacing & layout
- App shell: full-width 3.875rem top bar (logo, breadcrumb, "API requests left" pill, theme toggle, avatar menu) over a 15rem sidebar with an icon and a name for every page, grouped under Profiles and Open source, with Star on GitHub, Settings and Collapse at the bottom. Collapse shrinks it to a 4.5rem icon rail with tooltips (remembered in localStorage `gpa-sidebar-collapsed`). Below 960 px it becomes a labelled drawer.
- Every page opens with a left-aligned page header (`.hero`: eyebrow, title, description, input, actions) above a hairline.
- Content max-width 80rem (1280–1440 px depending on screen); radii 8 / 12 / 16 / 22 px; cards are `--surface` with a 1 px border; `.card--glow` adds a violet corner glow.
- Landing page (`/`, `lp-` classes): two-column hero (copy left, tilted product preview right) on a lavender gradient, black "Continue with GitHub" button (white in dark mode), 78rem sections.

### Motion
- 150–200 ms colour/border transitions; Motion for page fades and the landing hero stagger; everything respects `prefers-reduced-motion`.
- React Bits (D-015) where motion helps: Aurora behind the landing hero and sign-in (lazy-loaded WebGL), Rotating Text for the hero phrase, Shiny Text on the "New" pill, Logo Loop for the programs strip, Tilted Card for the hero preview, Spotlight Card for landing features and app-home tools, Star Border around the final CTA, Count Up (via `AnimatedValue`) for stat numbers.

### Components & tone
- Hand-written CSS components (no UI library): buttons (`.btn`, `--primary`, `--ghost`, `--github`, `--sm`, `--lg`; `.pdf-export-btn` is the secondary style), chips, cards, pills, modal.
- Icons: Lucide (`lucide-react`); achievements use Lucide icons in violet hexagons; `GithubIcon` for the GitHub mark; `BrandMark` (3×3 contribution squares on a violet gradient) is the logo. The mock-up used GitHub's own logo as the brand; we keep our own mark so the app doesn't look like an official GitHub product.
- Copy is short, plain and friendly; numbers are always explained (score breakdown, tooltips).

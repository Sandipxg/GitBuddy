# Context

## Product context
- **Name:** GitBuddy (renamed from GitHub Profile Analyzer, D-016)
- **Owner:** Sandip (open-source project)
- **Domain:** developer analytics on top of the public GitHub REST API
- **Key terms:**
  - **Developer score** — weighted sum of stars, forks, followers and original repos (see [Architecture](./Architecture.md#custom-algorithms)).
  - **Persona** — label derived from the dominant language (e.g. "Frontend Architect").
  - **Tier** — label derived from the score (e.g. "Rising Star").
  - **Repo audit** — share of repos that are original, described, licensed and have a homepage.
- **Constraints:** free hosting (Vercel, one auth function), GitHub API = 5,000 requests / hour per signed-in user.

## Design system
Design v4 "playful" (D-020), locked by the owner from the theme canvas (option P1). Base tokens live in `src/styles/tokens.css`; `src/styles/playful.css` (loaded last) overrides them and restyles shared components. **Light is the default**; dark applies only when the user picks it (`localStorage["gpa-theme"] = "dark"`). Components only use tokens.

### Colours
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #ecebf1 + 22 px dot grid | #141418 + dot grid | Page background ("dotted paper") |
| `--surface` / `--surface-2` | #fff / #f5f4f8 | #1e1e25 / #26262f | Cards, insets |
| `--border` / `--border-strong` | #dcdbe3 / #c9c8d2 | dark greys | Hairlines and the pressed edge |
| `--text` / `--text-muted` / `--text-subtle` | #141418 / #4a4a55 / #62626f | light greys | Copy |
| `--brand` (= `--pl-orange`) | #ff5a1f | #ff6a2e | Primary buttons, active rail item, links, charts, rank #1 |
| `--brand-text` | #c2380a | lighter orange | Orange text that passes contrast |
| `--pl-blue` | #2449e0 | | Second colour: rank #2, second chart series, comparison side B |
| `--pl-ink` | #141418 | | Rank #3, GitHub button |
| `--pl-mint` / `--pl-yellow` | #3ddc97 / #ffd84a | | Stickers (star, "Season 7" tape) |
| `--press` | `0 6px 0 var(--border-strong)` | | The flat "pressed" shadow under cards and buttons |

Charts use `SERIES_COLORS` (`components/chartStyles.ts`), starting orange, blue. The contribution heat-map scale is orange. Tier colours are unchanged.

### Typography
- **Onest Variable** for text, **Tektur Variable** (weight 700–900) for headings, big numbers and scores, **Caveat Brush** for hand-written notes and eyebrows, **Doto Variable** reserved for LED-style numbers, Geist Mono for code. All self-hosted with Fontsource.
- Landing h1 `clamp(4rem, 9.5vw, 8.6rem)`, weight 900, line-height 0.86. Numbers use `tabular-nums`.

### Scale
- The whole UI is sized in `rem` and the root font size grows with the screen: 16px (<1366px), 17px (≥1366), 18px (≥1600), 19px (≥2200). Text, buttons, cards, the top bar and the rail scale together, so large monitors don't look zoomed out. Hairlines, radii and shadows stay in px; media queries stay in px.
- Body text is 0.9375rem, buttons 0.875rem, and no label goes below 0.72rem. Lucide icons in buttons, chips, the rail and the top bar are sized with CSS so they scale with the text.
- PDF export temporarily resets the root to 16px, so reports look the same on every screen.

### Spacing & layout
- App shell: full-width 3.875rem top bar (logo, breadcrumb, "API requests left" pill, theme toggle, avatar menu) over a 15rem sidebar with an icon and a name for every page, grouped under Profiles and Open source, with Star on GitHub and Settings at the bottom. Below 960 px it becomes a labelled drawer.
- Every page opens with a left-aligned page header (`.hero`: eyebrow, title, description, input, actions) above a hairline.
- Content max-width 80rem (1280–1440 px depending on screen); radii 10 / 14 / 20 / 28 px; cards are flat white `--surface` with a 1 px border and the `--press` bottom edge; buttons press down 4 px on click.
- Landing page (`/`, `lp-` classes): two-column hero. Left: orange hand-written notes, the "Climb the board" headline, lead text, "Check my rank" (orange) and "Analyze a profile". Right: `HeroBoard`, a flat live top-3 card (refreshes every 20 s) with your own row or a "Where do you rank?" prompt, decorated with a yellow "Season 7" tape and a mint star. A curved grey SVG ribbon with text on a path (`textPath`) runs behind the hero; its words keep moving forward along the curve (`MovingRibbon`, static under reduced motion).

### Motion
- 150–200 ms colour/border transitions; Motion for page fades and the landing hero stagger; everything respects `prefers-reduced-motion`.
- React Bits (D-015) where motion helps: Aurora behind sign-in (lazy-loaded WebGL), Logo Loop for the programs strip (fades in when scrolled into view), Spotlight Card for landing features and app-home tools, Count Up (via `AnimatedValue`) for stat numbers.

### Components & tone
- Hand-written CSS components (no UI library): buttons (`.btn`, `--primary`, `--ghost`, `--github`, `--sm`, `--lg`; `.pdf-export-btn` is the secondary style), chips, cards, pills, modal.
- Icons: Lucide (`lucide-react`); achievements use Lucide icons in orange hexagons; leaderboard badges are embroidered patches (`patchSvg`, D-023) with Bronze/Silver/Gold/Legendary tiers; `GithubIcon` for the GitHub mark; `BrandMark` (3×3 contribution squares on an orange gradient) is the logo. The mock-up used GitHub's own logo as the brand; we keep our own mark so the app doesn't look like an official GitHub product.
- Copy is short, plain and friendly; numbers are always explained (score breakdown, tooltips).


## GitHub Wrap theme
- **Paper** (chosen 2027-01-01 from four proposals): cream `#fbf6ee` with the site's dot grid (`#d9cfc2`), ink `#141418` outlines (2.5–3px) and offset shadows, GitBuddy orange `#ff5a1f`, yellow `#ffd84a`, green `#39d353`, purple `#7c4ae6`.
- Small headings in the hand-lettered font (`--font-hand`) in `#c2380a`; big numbers in the display font with an orange offset shadow; a yellow sticker per slide; chunky orange buttons.
- Effects stay in the same style: starburst (total), cartoon flames (streak), confetti (developer type, summary), drifting outlined squares. No mascot for now (the owner will supply a design).

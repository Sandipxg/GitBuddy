# Progress

## 2027-01-01 — Share text matches the Wrap and the link
- The shared post now says what the link really does (T-067): the link opens the sharer's Wrap as a story, so the invite reads *Watch my whole year as a story, then tap "Get your Wrap" to see yours 👇*. Someone else's shared wrap gets *Watch the whole year…*.
- The pull-request line uses the same numbers as the "Working with others" page: all pull requests of the year and the merged share (*271 pull requests, 88% merged*). Before, it counted merged PRs in GitHub's sample of 100 only.
- Visitors opening someone else's wrap now get a **Get your Wrap** button in the page header and on the end screen, which says *That was @login's year*, *Share this Wrap*. The intro page names the owner (*Sandip's 2026 on GitHub*, *Play the Wrap*) instead of *Your 2026*.

## 2027-01-01 — LinkedIn on phones: share menu with the post written in
- Opening the LinkedIn app directly lands on its home feed: the app ignores any text sent along, and LinkedIn offers websites no deep link to a pre-filled post. On phones, **Share on LinkedIn** therefore opens the system share menu with the whole post; picking LinkedIn opens the app on a new post with everything written in (T-066, owner's choice). The share menu opens straight from the tap (Safari requires it); the post is also copied. Computers keep LinkedIn's composer with the text filled in. The Android app-link intent is removed.

## 2027-01-01 — Returning to a Wrap; LinkedIn app from Brave
- Once a wrap has been watched to the end, opening it again in the same browser (same account and year) goes straight to the share section, with Watch again (T-065). Stored in `localStorage` (`gitbuddy:wrap-seen:<login>:<year>`).
- Android: **Share on LinkedIn** now asks Android to open LinkedIn's own composer link in the LinkedIn app (`intent://www.linkedin.com/feed/?shareActive=true&text=…#Intent;scheme=https;package=com.linkedin.android;…`). The previous link asked for the app's share screen directly, which browsers such as Brave refuse to open from a web page, so they fell back to the website. The web composer stays the fallback; the post is still copied on every tap.

## 2027-01-01 — Share on LinkedIn opens LinkedIn directly
- **Share on LinkedIn** (T-064) is now a real link instead of the share menu. Android: an intent that hands the whole post to the LinkedIn app's share screen (`com.linkedin.android`, `ACTION_SEND`), with LinkedIn's web composer as the fallback. iPhone / iPad: LinkedIn's composer link in the same tab, which iOS opens in the LinkedIn app when installed. Computers: the composer in a new tab. Every tap also copies the post, in case the app keeps the link but drops the text. Link building lives in `src/lib/wrapShare.ts` (`linkedInHref`, tested).

## 2027-01-01 — Share on LinkedIn with the whole post
- **Share on LinkedIn** (T-063) now carries the whole pre-written post (emoji, highlights, invitation, link, hashtags). Phones: the system share sheet with the post as text, so picking LinkedIn opens the app with the post ready. Computers (or phones without the share sheet): LinkedIn's composer (`/feed/?shareActive=true&text=`) with the text filled in; LinkedIn builds the preview card from the link in the text. The text is copied to the clipboard as a safety net.

## 2027-01-01 — One LinkedIn button
- The share section has a single **Share on LinkedIn** button (T-062): it opens LinkedIn's share window with the Wrap link (shown with its multi-page preview card) and copies the pre-written post to the clipboard, with a note to paste it above the link. LinkedIn doesn't accept pre-filled text from websites, so one paste is the shortest path.
- The LinkedIn carousel (PDF) and Download PDF are removed, with the PDF-making code and the summary card it used. Post on X and Copy link stay.

## 2027-01-01 — LinkedIn sharing that works
- **Post link on LinkedIn** (T-061) now opens LinkedIn's official share dialog (`/sharing/share-offsite/?url=`) with the Wrap link, whose preview is the multi-page image, and copies the post text to the clipboard at the same time. The old prefilled-text feed link was unreliable.
- **LinkedIn carousel** is two steps: *Make LinkedIn carousel* builds the PDF, then *Share carousel to LinkedIn* opens the device share sheet with the PDF attached and the post text (phones and browsers that share files; pick LinkedIn). Elsewhere, *Open LinkedIn with the carousel* downloads the PDF, copies the text, opens LinkedIn and says how to add the PDF (More → Add a document). A Download PDF button appears once it's made. Two clicks because browsers only open share sheets and tabs right after a click.
- LinkedIn offers websites no way to attach a file to a post directly (only its partner API), so the share sheet is the way to get the PDF attached (D-032).

## 2027-01-01 — Wrap music that follows the story
- New music engine (T-060, `src/lib/wrapMusic.ts`): an original loop (C–Am–F–G, 120 bpm) with a melody hook, bouncy octave bass, detuned pads, claps, hats and shaker, a dotted-eighth echo and a compressor. Four energy levels follow the story: calm pad and arpeggio on the intro, the groove from the first numbers, the hook in the middle, and full energy with sparkle on the fire streak, the badges and the developer type. A soft whoosh plays between slides; the developer-type reveal gets a rising sweep, a crash and a bright chord.
- `render()` renders the music offline, used to make listening previews.

## 2027-01-01 — Shorter share invitation
- The pre-written LinkedIn / copy post now ends with "Curious what your year looks like? Get your own GitHub Wrap 👇" (no sign-in instructions), then the link and hashtags (T-059).

## 2027-01-01 — Sharing after the story
- The "Share it" slide is gone (T-057): the story ends on the developer type. When the last slide finishes (or you tap past it), the story closes and the page shows "That was your 2026 🎁": the Wrap card with **Watch again**, and **Post on LinkedIn**, **LinkedIn carousel (PDF)**, **Post on X**, **Copy link** and **Download image**, plus the pre-written post with **Copy text**.
- Pre-written posts (`src/lib/wrapShare.ts`): the year's highlights (contributions and active days, longest streak, busiest month, top language, merged PRs, developer type), then "Curious what your year looks like? Open the link, sign in with GitHub and get your own GitHub Wrap in seconds 👇", the link and hashtags. A short version fits X's limit; someone else's wrap is written as "@login's". The shared link leaves out `?year=` for the default year.
- The LinkedIn carousel still ends with the summary card page.
- Follow-up (T-058): the share section no longer shows the post text box or a single image; instead a fanned stack of four real pages from the Wrap (total, fire streak, busiest month, developer type) with an "N pages" badge makes it clear it's a story of many pages. Buttons: Post on LinkedIn, LinkedIn carousel (PDF), Post on X, Copy link; the post text is filled in automatically.
- The link-preview image (`/api/wrap`) is now a fan of four portrait story pages (big number with starburst, streak with flames, busiest month bars, developer type) next to "@login · 2026 on GitHub, wrapped · A story in N pages", the GitBuddy logo and "Sign in with GitHub to get yours".

## 2027-01-01 — "Working with others" about people
- The collaboration card (T-056) keeps its numbers but now looks like a community: you in the middle of a network, linked by moving dashed lines to the avatars of the people and organizations your pull requests landed in (friendly paper people fill the empty seats), a merge-rate sticker, the PR / review / issue counters, and a crowd of paper people cheering and waving along the bottom. Carousel pages keep the footer readable on a paper label.

## 2027-01-01 — Richer Wrap cards; GitBuddy rank, badges and "Your GitBuddy"
- **Where your commits went** (T-055): the top 3 repositories with commit counts and a bar each, plus **Started this year**: the repositories created in the year with their stars (up to 3, then "+N more").
- **Language of the year**: an animated donut of the language split with the top language's share in the middle, the language name large, and a legend.
- **Working with others**: a merge-rate gauge, pull request / review / issue counters, and the avatars of the people and organizations where the pull requests landed.
- New card **My badges on GitBuddy**: the user's rank (#11 of 213), league, Pulse, title and level, and their badges as patches (as many as fit, then "+N others"). Not ranked yet: an invitation to check their rank.
- New card **Your GitBuddy**: the ranked developer whose year is closest (six measures on a log scale, `src/server/wrapMatch.ts`, `GET /api/wrap?match=1…`), with a % match and a you-vs-them table.
- The Wrap query now also reads the year's new repositories (name, stars, language) and PR owners' avatars. Tests: `wrapMatch.test.ts`, more cases in `wrap.test.ts`.

## 2027-01-01 — Wrap without a mascot
- Bit, the mascot, is removed everywhere (T-052): Wrap slides and their speech bubbles, the LinkedIn carousel pages, the landing / app-home Wrap feature and the link-preview image. Three rounds of replacement designs were proposed and none was chosen; the owner will supply a design later. Slides got back the space that was reserved for the mascot.
- The bottom bar of the Wrap story is removed: previous / next buttons, the slide counter and "Skip to summary" (T-054). Moving through the story: tap the right or left side of the card, the arrow keys, or autoplay; holding on a card (or Space, or the header pause button) pauses.
- Animation check in a real browser, slide by slide: text entrances, count-up numbers, starburst, fire, calendar, crown, confetti and badge beams all run. Fixed a leak: old slide backgrounds were never unmounted and kept animating invisibly (by the last slide, every earlier background was still running); now only the current one exists. Added small continuous motion where slides went still after their entrance (the #1 repo card, the language planet, the merged tile and merge icon).

## 2027-01-01 — GitBuddy branding on every Wrap card
- Every Wrap slide, the summary card, each LinkedIn carousel page and the link-preview image carry the GitBuddy logo and wordmark (T-051). No web addresses on the cards any more: the carousel footer and the preview image used to show the site's URL.
- Sign-in is made clear: the landing Wrap feature says "Sign in with GitHub to get your Wrap", the preview image says "Sign in with GitHub to get yours", and the preview description mentions it.

## 2027-01-01 — Wrap link previews; livelier Wrap feature
- Shared `/wrap/<login>` links now show a real preview on LinkedIn, X, WhatsApp and Slack (T-050): a 1200×627 Paper-theme image with the person's contributions, active days, longest streak, PRs, reviews, busiest month, top language and developer type, plus Bit, and the title "@login's 2026 GitHub Wrap". Before someone saves their wrap, the image is a "???" teaser with their name.
- Opening your own wrap saves that summary automatically (`POST /api/wrap`): the server fetches the year from GitHub with your token and checks it's really you, so nobody can save numbers for someone else. New table `wrap_snapshots` (migration 005, applied).
- The Wrap logic that both sides need moved to `src/server/wrapData.ts`; `src/lib/wrap.ts` wraps it for the browser.
- The Wrap feature on the landing page and app home now shows three real mini slides in the Paper look (spinning starburst, burning streak, developer-type badge with confetti, each with a mini progress bar), with Bit waving "Tap to play!"; the fan spreads on hover.

## 2027-01-01 — GitHub Wrap: Paper theme
- Theme chosen from four proposals (T-049): **Paper**, the same look as the rest of GitBuddy. Every Wrap slide is now cream paper with the site's dot grid, black outlines and chunky offset shadows, the hand-lettered orange eyebrow, a yellow sticker per slide ("Big number", "On fire", "Top 3"…), and outlined contribution squares drifting at the edges. The earlier dark scenes (space, city, synthwave and so on) are gone.
- Special moments in the same style: a spinning yellow starburst behind the total, cartoon flames with black outlines burning up from the bottom of the streak slide (the number flickers orange to yellow), and paper confetti on the developer type and summary. Lists, tiles, month bars and the calendar are outlined paper cards; Bit now has black outlines.
- The Wrap feature on the landing page and the app home uses the paper look too. The LinkedIn carousel PDF follows automatically.
- Stylesheet rewritten as one clean file (`src/styles/wrap.css`); `src/components/wrap/Scenes.tsx` removed.

## 2027-01-01 — GitHub Wrap, livelier
- Wrap slides (T-046) now have moving backgrounds: drifting colour blobs, a slow dot grid, and one scene per slide (rising contribution squares, light rays, flame embers, twinkling stars, orbiting dots, confetti). Text pops in piece by piece; the calendar cells pop in; the busiest month glows.
- **Bit**, GitBuddy's own mascot (a contribution square with a face, not GitHub's Octocat), walks to a new spot on every slide, changes pose (wave, cheer, dance, think, point, sleep) and comments on the numbers in a speech bubble. Bit is in the LinkedIn carousel pages too.
- **Music:** an original loop (C–G–Am–F, 116 bpm) synthesised live with the Web Audio API (`src/lib/wrapMusic.ts`), no audio files. Starts with "Play my Wrap"; mute button remembered between visits; pauses when the tab is hidden.
- **Scenes (T-047):** every slide has its own illustrated, animated background instead of a flat gradient: deep space with a ringed planet and shooting stars (intro, summary has northern lights), comic pop-art starburst (total), a night city whose lit windows are the user's real days (calendar), a burning streak slide with a wall of flames, glowing embers and a flickering big flame, a synthwave sunset with a moving neon grid (busiest month), falling code rain (repositories), orbiting planets (language), a glowing network with data flowing (collaboration), and a stage with swinging spotlights (developer type). Extra effects: shockwaves behind the total, a light sweep over the calendar with the biggest day pulsing, a crown over the busiest month, shine sweeps on cards, a glowing language planet, light beams behind the badge, a rainbow ring round the avatar, a holographic sheen on the summary card.
- **One theme (T-048):** all slides now share the site's look instead of a different colour world each: the ink card with orange and purple glows from the landing teaser, GitBuddy orange, yellow and purple, the hand-lettered orange eyebrows and the chunky orange buttons. The scenes keep their shapes but use that palette (the city's windows and the calendar glow orange to yellow).
- **Autoplay:** each slide stays 6.5 s with the progress bar filling, then moves on; hold on the slide (or press Space, or the pause button) to pause. Stops at the summary.

## 2027-01-01 — GitHub Wrap
- New **GitHub Wrap** (T-045) at `/wrap` and `/wrap/<username>` (`?year=` for other years; defaults to last year, or this year in December). A year on GitHub played back as a story: total contributions, active days with the year's calendar and biggest day, longest streak and favourite weekday, busiest month, top repositories (private ones are named "A private repository"), language of the year, pull requests, reviews and issues, and a developer type (Reviewer, Open Source Explorer, Machine, Weekend Warrior, Bug Hunter, Idea Machine, Builder, or Quiet Year).
- Tap, click or use the arrow keys to move through it; "Skip to summary" jumps to the end card, which can be downloaded as an image, shared as a link or posted to X.
- **LinkedIn carousel** button: makes a PDF with one 1080×1350 page per slide, then "Open LinkedIn" starts a post with a caption; the user adds the PDF with "Add a document" (D-029).
- Featured on the landing page (a "Your 2026 on GitHub, wrapped" section after the hero, and in the ribbon) and as a banner on the app home; in the sidebar under Home and in the command palette.
- Data: one GraphQL request from the browser with the user's own token (`src/lib/wrap.ts`, tests in `wrap.test.ts`).

## 2026-12-28 — Calmer Analyze and Compare pages
- Analyze profile: one card per section and no boxes inside cards. Stats sit in a strip split by hairlines; the developer score joins the profile card; the score formula is a quiet line of text; highlights, top repositories and recent activity are plain divided rows; issue and PR figures and the repository audit are divided strips.
- Compare profiles: the "Two developers, one scoreboard" empty card is gone; before two names are entered, the heading and form sit centred on the page.
- Compare results (T-042): one card with flat sections. Each developer is a block with a coloured side line and a stat strip split by hairlines (no tiles); "vs" is plain text; the winner is a quiet line, not a green box; the metric table has no frame and the developer score row sits under a strong rule; skill shape and language overlap sit side by side split by a hairline (stacked on narrow screens); the dates are one divided strip.
- Responsive pass (T-043): every page checked at 360, 390 and 768 px for sideways scrolling (none found). Compare: the developer blocks stack below 900 px, the score stays on one line ("66 / 100"), and the label shortens to "Score" below 1100 px (the points show on wide screens).
- My Profile (T-044): the "Add this card to your GitHub README" dropdown (which repeated the card) is gone. An **Add on your GitHub** button now sits next to Share on LinkedIn: one click copies the README snippet for the theme shown, the button reads "Copied" and a line explains where to paste it. If the browser blocks the clipboard, the snippet shows ready to select.

## 2026-12-28 — Card customization; landing sections
- **Customize** on My Profile opens a window with a live preview of the real card: colour (League, Orange, Blue, Purple, Green, Pink, Mono), theme, which badges to show and in what order (up to 10), and the stat tiles on or off. Saved per user (D-028) and used everywhere the card appears: My Profile, link previews (PNG), README embeds.
- New table `card_prefs` (`db/migrations/004_card_prefs.sql`, applied to Neon). `POST /api/card` saves your own settings (signed in, on the board); `GET /api/card?user=…&format=prefs` reads them.
- Landing: the "No black box" scoring section and the final "Ready to find your next contribution?" call to action are replaced by **Badges** (five badges with all four tiers, real patch art) and **Your card** (an example card with customize, share and README points, and "Get your card").

## 2026-12-28 — Shareable card with a preview
- Shared cards now open `/card/<login>`, which needs sign-in (like the rest of the app). Its link preview on WhatsApp, LinkedIn, X and Slack is the card itself, as a 1200 px PNG, so people see it before opening the link (D-027).
- `/api/card?…&format=png` renders the same SVG to PNG with resvg and the bundled Onest font.
- My Profile: X and LinkedIn buttons have their logos; "Copy image link" removed; Share, X and LinkedIn all share the card page.

## 2026-12-28 — New launch film; badge shelf
- New 35-second launch film in the landing Demo section, made with the `product-video` skill from the claude-motion-skills repo: script, voice, original music and animation (one repo card followed from a wall of "good first issue" repos, through Repo Buddy's score and an honest "archived" verdict, to unclaimed SWoC/GSSoC issues and a climb up the leaderboard). The film's script and settings are kept in `docs/media/launch-film.json`. Repo names and numbers in it are illustrations.
- My Profile badges: every tier of every badge is now its own medal (Bronze, Silver, Gold, Legendary; 37 in all). Unlocked tiers in colour, locked ones in black and white; hover, focus or tap shows the tier's name and when it unlocks.

## 2026-12-28 — My Profile
- New **My Profile** page (`/me`) in the signed-in app, replacing Leaderboard in the sidebar: your shareable card, rank with "Check again", Pulse breakdown, level and title, and every badge with its progress.
- The rank card that sat beside the leaderboard moved here. The leaderboard is now a full-width board with a "You · #18 · My Profile →" strip.
- Card redesigned (D-026): league-coloured header band with avatar, name, title, league and rank; Pulse ring; four stat tiles; progress to the next league; up to ten badge patches. Same SVG for My Profile, the PNG download and GitHub READMEs.
- Sharing the card: Download PNG (2×), Share, Copy image link, Post on X, Share on LinkedIn, README snippet.

## 2026-12-28 — Sharing fixed
- Share button: on touch devices a failed share sheet now falls back to copying; copying falls back to the old copy command; if a browser blocks both (LinkedIn and other in-app browsers), the link is shown selected to copy by hand. Before, nothing happened.
- Opening a shared profile, comparison, contributions or Repo Buddy link while signed out now says what was shared ("Someone shared @octocat's profile analysis with you") with avatars, instead of a generic sign-in page.
- Link previews: `middleware.ts` gives preview bots (LinkedIn, WhatsApp, X, Slack…) a title, description and avatar that name the shared profile or repo (`src/server/shareMeta.ts`).

## 2026-12-28 — Docs page, FAQ removed
- The "How ranking works" guide moved from the bottom of /leaderboard to a new public **Docs** page at `/docs`, linked in the top nav where FAQ was and in the footer. The leaderboard keeps only the "How ranking works" link; the "What do leagues, titles and badges mean?" link is gone.
- The landing page FAQ section was removed.

## 2026-12-28 — Leaderboard speed and layout
- The board lagged: every Legendary patch animated non-stop with an SVG blur, and the sticky nav used a live backdrop blur. Measured idle main-thread work went from ~337 ms to ~12 ms per 3 s.
- Legendary patches are static (shimmer only on hover, off with reduced motion), small patches skip invisible stitch details, rows re-render only when their data changes, rows use CSS containment, and the guide renders only when scrolled near.
- Layout: fixed columns so badges, league and score line up on every row; centred header; locked badges on the card say "Bronze at …" instead of long paragraphs.

## 2026-12-28 — Cleanup and Programs fix
- Removed the team dashboard, the "Star on GitHub" sidebar link and the "API requests left" pill (D-024).
- Sidebar: Home, Leaderboard and My contributions grouped at the top; Profiles and Open source below.
- Programs: SWoC added (first, with GitBuddy's SWoC issues and guide); GSSoC 2026 and GSoC 2027 labels; only issues updated in the last six months; topic-based programs list only projects with open good first issues; clearer empty and error messages.
- 20 new SWoC27 issues (#191–#210): 15 Easy, 3 Medium, 2 Hard.

## 2026-12-28 — Moving ribbon
- The curved ribbon behind the landing hero now scrolls: its words keep moving forward along the curve in a seamless loop (`MovingRibbon`). Paused off screen, static under reduced motion. Phones get the same motion on the short ribbon.

## 2026-12-28 — Embroidered badges
- Proposed 12 badge designs in two rounds on the design canvas; the owner picked embroidered patches (C5).
- New badge art (D-023) in the app and on the README card, with a new **Legendary** tier: bronze plain, silver satin, gold with gold thread and stars, legendary with a shimmering rainbow border, glow, crown star and "LEGEND" ribbon.
- Guide, card and board rows updated; tests for the patch art and the legendary tier.

## 2026-12-28 — Mobile pass
- Audited every page at 360 and 390 px (no sideways scroll, no page errors) and fixed what looked wrong on phones.
- Leaderboard: the score stays on the row (the league moves under the name); your card folds the Pulse breakdown, level and locked badges behind "Show Pulse breakdown and all badges", and shows earned badges as a row of medals.
- Landing: a shorter curved ribbon under the Top 3 card on phones (the wide one was cropped away); FAQ questions get side padding; the final call to action is a plain button (the star border drew a double frame).
- App top bar: the "Ctrl K" hint becomes a search icon on phones; profile score no longer breaks "66 / 100" over two lines; bigger tap targets for footer links and guide links.

## 2026-12-28 — Ranking v2
- Badges redesigned (D-022): ten families, bronze/silver/gold medals with icons, plain names, thresholds tuned to the real board. New Founding 100 and Top 25/10/3 badges.
- Level titles (Newcomer → Legend) on rows, your card, the hero board and the README card.
- Your card: Pulse breakdown by part, gap to the next league, level progress, and progress to every next badge tier.
- "How ranking works" guide on /leaderboard; league filter link points to it.
- README card draws badges as medals with icons and shows the league icon and title.

## 2026-12-28 — Visitor analytics
- Leaderboard grew from 3 to 90 ranked users in one morning (SWoC launch), but there was no way to count visitors.
- Enabled Vercel Web Analytics on the project and added `@vercel/analytics` (D-021). FAQ updated.

## 2026-12-28 — Design v4: playful theme
- New theme (D-020) across the whole app: dotted paper background, Tektur headings, Onest text, Caveat Brush notes, orange / blue / ink palette, flat cards and buttons with a pressed edge. Light is now the default.
- New landing hero: "Climb the board", hand-written notes, curved text ribbon, "Season 7" sticker, and `HeroBoard`, a flat live top-3 card that shows your own rank and the gap to the podium when you're signed in.
- Leaderboard page restyled: coloured rank squares, orange "you" row, Tektur scores. Violets replaced with orange in profile, compare, Repo Buddy, sign-in, charts and the README rank card.
- FAQ "Do you store my data?" now explains what the leaderboard saves.
- README: new screenshots for every page plus a leaderboard section; theme description updated.

## 2026-12-26 — Social Winter of Code Season 7
- GitBuddy is a selected SWoC Season 7 project. Added labels `SWoC27`, `Easy` (+20), `Medium` (+30) and `Hard` (+40), following swoc.in's scoring and the tag other Season 7 projects use (SWoC hasn't published official label names).
- 19 new SWoC issues (#111–#129: 8 Easy, 8 Medium, 3 Hard), mostly around the leaderboard and README card, and 16 existing unassigned issues tagged.
- `docs/SWOC.md`: dates, points, labels, how to take part and fair-play rules; linked from CONTRIBUTING and the README.
- GitBuddy Bot's daily issues now also get `SWoC27` and the matching SWoC difficulty label.

## 2026-12-18 — GitBuddy Bot
- New maintainer bot on GitHub Actions (D-019, docs/Bot.md): Claude reviews every PR with inline suggestions and a verdict; PRs that are approved and green are squash-merged automatically; new issues are labelled and answered; `/assign` self-assignment with 7-day reminders and 10-day unassign; one new contributor issue every other day with rotating difficulty; stale PR cleanup; Dependabot with patch/minor auto-merge; owner-only `@claude` for real work.
- Maintainer commands: `/merge`, `/lgtm`, `/hold`, `/review`, `/close`, `/label`, `/assign`.
- Scripts in `.github/bot/` with `node --test` unit tests, run in CI and `npm run check`.

## 2026-12-18 — Live leaderboard
- New public page `/leaderboard` with a "Leaderboard" link in the top navbar (trophy button on mobile) and the app sidebar; the landing page is unchanged (T-024, D-017).
- Checking a rank needs GitHub sign-in and always ranks the signed-in account; after sign-in the check runs automatically on return. Rows link to each GitHub profile; the board refreshes every 20 s.
- Server: `api/leaderboard.ts` + `src/server/` (rules, Neon and in-memory stores). Limits: 3 checks per account per 24 h; >10 checks in 10 min or >30 in 24 h from one IP blocks it for 24 h.
- Database: new Neon project `gitbuddy` (Postgres 17, us-east-1), migration `001_leaderboard.sql` applied; `DATABASE_URL` and `LEADERBOARD_SALT` set on Vercel (Production).
- Landing nav and footer moved to `components/SiteChrome.tsx` so both public pages share them.
- Fix: `api/` runs on Vercel as native ES modules, so relative imports in the leaderboard function graph use `.js` extensions (the first deploy failed with FUNCTION_INVOCATION_FAILED).
- The check panel is now a username field and a "Check rank" button; signed-out users are sent to GitHub sign-in and the check runs on return. Signing in as a different account checks that account (you can only check your own rank).
- Fix (D-019): signed-in users had no GitHub login in their session, so "Check rank" bounced through GitHub and did nothing. The login is now kept at sign-in, the rank check verifies identity from the GitHub token, and signing in after sign-out shows GitHub's account picker. Tested end to end locally with GitHub faked: sign in from the leaderboard, automatic check, second check, sign out.
- Leaderboard mobile pass (checked on iPhone SE, iPhone 13 and Galaxy S9+):
  - Nothing is cut off at 320 px wide.
  - Long names are shortened with "…", and each row shows its league.
  - Before a check, the board comes first and a compact "your card" note sits below it.
  - Every button is at least 32 px tall.
  - The username field uses 16 px text, so iOS Safari doesn't zoom in.
  - The top bar says "Open app" on narrow phones.
- Leaderboard page compacted to fit one screen: the intro and rules text are gone, the heading sits beside the form, rows are tighter, the board scrolls inside the frame on desktop, badges are small chips, and the README snippet is behind a "Add this card to your GitHub README" toggle.
- Fix: "Check rank" now shows "Opening GitHub…" while sign-in starts, shows an error if sign-in can't start (it failed silently before), and confirms a finished check with your rank and a link to your card.
- GitBuddy Pulse (D-018): own activity score out of 100 over the last 12 months, six leagues, levels and 11 badges. Stats from one GitHub GraphQL request with the user's own token. Migrations `002` and `003` applied.
- "Your card" box beside the board (rank, Pulse, stats, badges) and `GET /api/card`, an SVG rank card with a copyable README snippet.

## 2026-12-16 — Launch video
- 20-second launch video made from the real app (Repo Buddy verdict, Programs, profile score), with an original soundtrack.
- Added to the landing page as a "Demo" section (`/media/gitbuddy-demo.mp4`, 3.3 MB, poster image, loads only on play) and to the README (poster linking to the demo).
- `vercel.json`: `/media/` excluded from the SPA rewrite.

## 2026-12-16 — Rebrand to GitBuddy
- Repository renamed to `Sandipxg/GitBuddy`; links updated in the app, README, CONTRIBUTING, CHANGELOG and issue templates.
- New production address: https://gitbuddy-project.vercel.app (page metadata, README, Setup, CHANGELOG; Vercel `BETTER_AUTH_URL` updated).
- Product renamed to GitBuddy (D-016): top bar, landing, sign-in, page titles, PDF reports, OAuth app name, page metadata, README, CONTRIBUTING and docs. Wordmark "Git" + violet "Buddy".
- Removed the sidebar's Collapse option: the labelled sidebar is the only desktop layout.

## 2026-12-16 — Labelled sidebar
- Owner found the icon-only rail hard to use. The sidebar is now 15rem wide with a name next to every icon, grouped under Profiles and Open source; the breadcrumb lines up with the content.
- A Collapse button at the bottom switches to the slim icon rail (with tooltips) and the choice is remembered. Mobile keeps the labelled drawer.

## 2026-12-16 — Interface scale
- Owner reported the UI looked zoomed out (small buttons and text) on every page. Root font size now steps 16 → 19px with screen width, and all layout sizes moved from px to rem, so everything scales together.
- Wider content (80rem), bigger buttons and icons, a minimum label size, consistent page-title sizes, a narrower landing headline that no longer wraps to five lines.
- Mobile: the score card no longer overflows, and the landing preview's URL bar stays on one line.
- PDF export keeps a fixed 16px base.

## 2026-12-16 — Contributor onboarding
- 30 new issues (#31–#60) labelled by difficulty, type and area; `hacktoberfest` and `gssoc` labels on open issues.
- Merged community PRs #61 (issue/PR templates), #62 ("Open issues + PRs" label) and #63 (Vercel URLs in page metadata); review requested on #17.
- README: contributor call-to-action, issue links by difficulty, program badges, contributors image. CONTRIBUTING.md rewritten (assignment rule, run without OAuth, review times); CODE_OF_CONDUCT.md added.
- Repository description, topics and Discussions must be set by the owner in GitHub settings (not possible from automation).
- README screenshots refreshed for design v3, with a new landing page shot (T-021).
- Version 2.0.0: `CHANGELOG.md` added; pinned "Start here" roadmap issue #67.

## 2026-12-16 — Design v3 (PR 29)
- Owner rejected design v2 and three canvas directions, then supplied a mock-up; this implements it (T-022, D-014).
- New tokens: indigo-navy + violet + cyan, Inter + Plus Jakarta Sans; violet glow backgrounds.
- New shell: full-width top bar (breadcrumb, API requests left, theme, avatar menu) over a 68 px icon rail with tooltips; labelled drawer on mobile.
- Landing: two-column hero with tilted product preview and black "Continue with GitHub"; brand-palette charts; hexagon achievement badges; score card with tier pill; violet-vs-cyan comparisons.
- React Bits (T-023, D-015): Aurora hero and sign-in backgrounds, rotating hero phrase, shiny "New" pill, looping programs strip, tilting product preview, spotlight feature and tool cards, star-border CTA, count-up stat numbers. Switched `framer-motion` → `motion`.
- Owner approved and merged.
- Next: refresh README screenshots (T-021).

## 2026-12-15 — Compulsory GitHub sign-in (PR 28)
- Sign-in with GitHub is now required for `/app` and every tool; the landing page stays public (T-020, D-013).
- `api/auth.ts`: Better Auth as one Vercel function, GitHub provider, cookie-only sessions (no database); a Vite plugin serves it in `dev` and `preview`.
- `AuthGate`, `/signin` page (error messages, setup notice when env vars are missing), user menu in the sidebar, landing CTAs switch to "Continue with GitHub" / "Open the app".
- The pasted personal token is gone: the signed-in user's OAuth token is used, kept in memory only and never persisted. Settings now shows the account and sign-out.
- Next: set up the GitHub OAuth App and Vercel env vars ([Setup](./Setup.md#deploy)), then refresh README screenshots (T-021).

## 2026-12-15 — Page polish (PR 13)
- Every tool page has the same header (eyebrow, title, description) and an empty state with examples before anything is searched (T-019).
- One monospace style for small uppercase labels and lighter heading weights across pages (`styles/polish.css`, loaded last).
- Repo Buddy: Lucide criteria cards, brand-tinted programs strip, smaller section headings.
- Mobile drawer no longer leaks a shadow when closed.

## 2026-12-15 — Design v2 and landing page (PR 12)
- New design system (D-012): zinc surfaces, emerald brand, Geist / Geist Mono, Lucide icons, quieter buttons and chips (T-017).
- App shell: grouped sidebar (Profiles, Repositories, Open source), API usage and settings in the sidebar footer, breadcrumb top bar, mobile drawer.
- Every page now opens with a left-aligned page header; the app home moved to `/app` with one search box for users or `owner/repo`, a tools grid and recents.
- Landing page at `/` (T-018): hero with an HTML product preview, programs strip, features, Repo Buddy spotlight, how it works, scoring, FAQ, CTA, footer.
- Next: page-by-page polish (T-019), then GitHub sign-in (T-020).

## 2026-12-15 — My contributions (PR 11)
- `/contributions/:user` (T-016): a user's merged pull requests to repositories they don't own (three search requests).
- `lib/contributions.ts` credits each PR to programs: Hacktoberfest by October + label/topic, GSSoC by label (year from "gssoc24"), CNCF/Apache/Mozilla/Python by organization (D-011).
- Page: stats, program credit cards that filter the list, merged-per-month chart, top projects with Repo Buddy links, PR list, "Copy as Markdown" for a CV.
- Entry points: "Contributions →" on profile analyses and a chip on the Programs landing page.

## 2026-12-15 — Repo comparison (PR 10)
- `/repo-compare/:o1/:r1/:o2/:r2` (T-015):
  - A recommendation ("X looks like the better pick") with its top three reasons.
  - Both verdicts side by side.
  - The five beginner checks aligned, with winners marked.
  - Twelve metrics, each labelled higher/lower is better.
  - Both repos' warnings.
- Entry points: "Compare with another repo" on every report, and a "Compare two repos" chip on the Repo Buddy landing page.
- `ComparisonSearch` is now generic (parser, labels, messages), shared by profile and repo comparison.

## 2026-12-15 — Issue filters (PR 9)
- Program and organization pages can filter open issues by difficulty (easy / medium / hard label families), opened within, comment count and "no linked PR yet", sorted newest, recently updated or fewest comments (T-014).
- Presets: "Fresh, unclaimed & easy", "Nobody has replied", "Ready for more". Every filter is a GitHub search qualifier, so counts stay accurate and "All on GitHub" opens the same search.
- Issues show a difficulty chip, a "New" flag (≤ 7 days) and "No replies yet".

## 2026-12-15 — Programs & organizations (PR 8)
- New `/programs` section (T-013): GSoC, GSSoC, CNCF, Hacktoberfest, Apache, Mozilla, Python and first-timers. Each shows open unassigned beginner issues and active projects, plus official links and caveats.
- Any GitHub organization at `/programs/org/:login`. CNCF projects and past GSoC orgs appear as chips that open their organization view.
- Repo reports show "Part of" badges (e.g. CNCF, GSSoC, Hacktoberfest); the Repo Buddy landing page links every program.
- GitHub's secondary (burst) search limit now shows a clear "wait a minute" message; header nav fits four items on 360 px screens.
- Decision D-010; backlog ideas added to Tasks.

## 2026-12-15 — Repo Buddy (PR 7)
- New section at `/repo` and `/repo/:owner/:name` (T-012): repository analytics (stars, contributors, commit activity, PR merge stats, languages, top contributors, releases).
- Beginner-friendliness score out of 100 with five explained checks, a verdict, warnings and step-by-step "your first contribution" guide; beginner issues are found through the repo's own labels.
- Discovery: search active repos with good-first / help-wanted issues by language, topic, size and recency, with quick-pick presets.
- Linked from the home page, header nav and every original repo in the profile analyzer's list. Decision D-009.
- Tests: 96 passing (22 new for `repoBuddy.ts`, repo URL parsing and routes).

## 2026-12-15 — README & docs refresh (PR 6)
- Rewrote the root README: current features, stack table, architecture diagram, scripts, docs links (T-011).
- New dark-theme screenshots, including the comparison insights view.
- Roadmap: ticked shipped items (token, caching, rate-limit errors, shareable URLs); Aim Definition of Done met.
- Next: backlog — events feed, team dashboards, Playwright smoke tests.

## 2026-12-15 — Insights features (PR 5)
- New `lib/insights.ts` (tested): achievements from profile data, language overlap (Jaccard), six-axis radar scores (T-008, T-009).
- Analyzer: "Highlights" card with earned badges and the top three original repositories; JSON export of the analysed data.
- Comparison: "Skill shape" radar chart and shared-language bars.
- Removed a stray screenshot committed in PR 4; root `*.png` is now git-ignored.
- Next: README refresh (T-011).

## 2026-12-15 — UI overhaul (PR 4)
- Replaced `index.css` / `App.css` / `Home.css` (~2,800 lines, much of it dead or global element overrides) with a token-based design system in `src/styles/` (T-007).
- New home page: search-first hero, example profiles, tool cards, feature grid, "how the score works" with the tier ladder.
- Fixed the mobile layout (profile card overflowed at 390 px); verified 390 px and 1300 px in light and dark.
- **Fix:** comparison PDF showed broken avatars (export started before the avatars were converted to data URLs).
- Added component tests for `SearchBar` and `RepoList` (66 tests).
- Next: comparison/analyzer feature extras (T-008, T-009).

## 2026-12-15 — Routing & app shell (PR 3)
- URL routes `/analyze/:user` and `/compare/:a/:b` with a tiny History-API router; browser back/forward works; share button copies the link (T-005).
- Sticky header with Analyze / Compare nav, live rate-limit pill, settings dialog (token is validated before saving, clear cache / recents) (T-006).
- Recent profiles and comparisons (persisted, max 8) shown as chips.
- Search accepts profile URLs / @handles, validates input, `/` focuses it; document title follows the page.
- Every file is now TypeScript (T-010); scoped the old global `form` / `input` CSS and removed leftover Vite template CSS.
- Found: profile card overflows on mobile (390 px) — fix planned in T-007.
- Next: UI refresh (T-007).

## 2026-12-15 — Data layer (PR 2)
- Added `src/lib` (typed): `analytics.ts`, `github.ts`, `compare.ts`, `format.ts`, `languageColors.ts` with unit tests (T-002).
- GitHub client paginates repos up to 500 (was silently capped at 100 because of `per_page=200`), maps 404 / 401 / rate limit / network to typed errors, supports an optional token (T-003).
- TanStack Query caches profiles (persisted to sessionStorage for 1 h); comparisons reuse the analyzer cache (T-004).
- **Fix:** comparison used a different "final score" (stars + forks + watchers) than the analyzer; both now use the same formula, shown as a breakdown.
- Analyzer: tier progress, score breakdown, "active in last 90 days", hireable badge; repo list gained language filter, hide-forks, topics, licence and archived tags.
- Next: URL routing + settings/recent searches (T-005, T-006).

## 2026-12-15
- Set up TypeScript (strict, `allowJs`), typed ESLint, Vitest + Testing Library, and a GitHub Actions CI workflow (T-001).
- Fixed existing lint errors; removed dead files (duplicate language utils, unused `StatCard`, `repoUtils`, Vite logo).
- Split vendor bundles (react / charts / motion) — no single chunk over 500 kB.
- Created `/docs` (moved `ARCHITECTURE.md` and `ROADMAP.md` into it).
- Next: typed analytics module with tests (T-002).

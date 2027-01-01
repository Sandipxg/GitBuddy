/**
 * The GitBuddy rank card as an SVG image (D-018, redesigned in D-026): shown
 * on My Profile, downloadable, and embeddable in GitHub profile READMEs.
 * Pure: the caller fetches data and the avatar.
 *
 * GitHub serves README images through its image proxy, which blocks images
 * nested inside an SVG, so the avatar must come in as a data: URI.
 */
import { iconMarkup } from "./icons.js";
import { patchSvg } from "./patch.js";
import { LEAGUE_COLORS, LEAGUE_ICONS, LEAGUE_LABELS, LEAGUE_MIN, LEAGUE_TEXT_COLORS, nextLeague, type Badge } from "./scoring.js";
import type { RankedEntry } from "./leaderboard.js";
import {
  CARD_COLORS,
  CARD_THEMES,
  CARD_THEME_LABELS,
  DEFAULT_CARD_PREFS,
  parseCardTheme,
  type CardPrefs,
  type CardTheme,
} from "./cardPrefs.js";

export { CARD_THEMES, CARD_THEME_LABELS, parseCardTheme, type CardTheme };

const ORANGE = "#ff5a1f";

const THEMES: Record<CardTheme, { bg: string; panel: string; border: string; text: string; muted: string; track: string; link: string }> = {
  dark: { bg: "#141418", panel: "#1e1e25", border: "#2c2c36", text: "#f3f2f7", muted: "#a3a3b2", track: "#2c2c36", link: ORANGE },
  light: { bg: "#ffffff", panel: "#f5f4f8", border: "#e3e2ea", text: "#141418", muted: "#62626f", track: "#e3e2ea", link: ORANGE },
  transparent: {
    bg: "none",
    panel: "rgba(128,128,128,0.12)",
    border: "rgba(128,128,128,0.35)",
    text: "#797979",
    muted: "#7c7c85",
    track: "rgba(128,128,128,0.28)",
    link: "#d94a12",
  },
  "high-contrast": {
    bg: "#000000",
    panel: "#0a0a0a",
    border: "#ffffff",
    text: "#ffffff",
    muted: "#d4d4d8",
    track: "#52525b",
    link: "#ff8a5c",
  },
};

const W = 480;
const PAD = 24;
const BAND = 124;
const FONT = "Onest, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const short = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : fmt(n));
const textWidth = (s: string, size = 11) => s.length * size * 0.6;

/** A badge patch centred on (cx, cy), the same art as the web app (D-023). */
function medal(b: Badge, cx: number, cy: number, r = 14, uid = "p"): string {
  const size = r * 2.3;
  return `<g><title>${esc(`${b.label}: ${b.description}`)}</title>${patchSvg({ id: b.id, icon: b.icon, tier: b.tier, size, uid, x: cx - size / 2, y: cy - size / 2 })}</g>`;
}

function frame(height: number, t: (typeof THEMES)[CardTheme], title: string, defs: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>
<clipPath id="c"><rect width="${W}" height="${height}" rx="18"/></clipPath>
<pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#ffffff" fill-opacity="0.16"/></pattern>
${defs}
</defs>
<g clip-path="url(#c)">
${t.bg === "none" ? "" : `<rect width="${W}" height="${height}" fill="${t.bg}"/>\n`}<g font-family="${FONT}">${body}</g>
</g>
<rect x="0.5" y="0.5" width="${W - 1}" height="${height - 1}" rx="18" fill="none" stroke="${t.border}"/>
</svg>`;
}

/** The coloured header band (league colour into GitBuddy orange by default), with a dot grid. */
const band = (from: string, to = ORANGE) =>
  `<linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

const footer = (t: (typeof THEMES)[CardTheme], height: number) => `
<line x1="${PAD}" y1="${height - 30}" x2="${W - PAD}" y2="${height - 30}" stroke="${t.border}"/>
<text x="${PAD}" y="${height - 12}" font-size="10" font-weight="700" fill="${t.link}">gitbuddy-project.vercel.app</text>
<text x="${W - PAD}" y="${height - 12}" font-size="10" text-anchor="end" fill="${t.muted}">Last 12 months · updated on each check</text>`;

export function renderCard(
  data: { entry: RankedEntry; total: number } | null,
  opts: { login: string; avatar: string | null; theme?: CardTheme; prefs?: CardPrefs },
): string {
  const prefs = opts.prefs ?? DEFAULT_CARD_PREFS;
  const t = THEMES[opts.theme ?? prefs.theme];
  if (!data) {
    const body = `
<rect width="${W}" height="${BAND - 40}" fill="url(#band)"/><rect width="${W}" height="${BAND - 40}" fill="url(#dots)"/>
<text x="${PAD}" y="36" font-size="12" font-weight="700" letter-spacing="0.1em" fill="#ffffff" fill-opacity="0.85">GITBUDDY PULSE</text>
<text x="${PAD}" y="62" font-size="19" font-weight="800" fill="#ffffff">@${esc(opts.login)} isn't on the board yet</text>
<text x="${PAD}" y="118" font-size="12.5" fill="${t.muted}">Check your rank at gitbuddy-project.vercel.app/leaderboard</text>`;
    return frame(144, t, `@${opts.login} isn't on the GitBuddy leaderboard yet`, band(ORANGE), body);
  }

  const { entry: e, total } = data;
  const league = LEAGUE_LABELS[e.league];
  const leagueColor = LEAGUE_COLORS[e.league];
  const custom = CARD_COLORS[prefs.color];
  const bandFrom = prefs.color === "league" ? LEAGUE_TEXT_COLORS.light[e.league] : custom.from;
  const bandTo = custom.to;
  // Ring and progress follow the card's colour; the league keeps its own colour by default.
  const color = prefs.color === "league" ? leagueColor : custom.to === "#141418" ? custom.from : custom.to;
  const name = e.name || e.displayLogin;
  const next = nextLeague(e.score);

  // Header band: avatar, name, title, league, rank.
  const ax = PAD + 36;
  const ay = 62;
  const avatar = opts.avatar
    ? `<clipPath id="a"><circle cx="${ax}" cy="${ay}" r="34"/></clipPath><circle cx="${ax}" cy="${ay}" r="37" fill="#ffffff"/><image href="${opts.avatar}" x="${ax - 34}" y="${ay - 34}" width="68" height="68" clip-path="url(#a)"/>`
    : `<circle cx="${ax}" cy="${ay}" r="37" fill="#ffffff"/><circle cx="${ax}" cy="${ay}" r="34" fill="${t.panel}"/><text x="${ax}" y="${ay + 8}" font-size="24" font-weight="800" text-anchor="middle" fill="${t.muted}">${esc(e.displayLogin[0]?.toUpperCase() ?? "?")}</text>`;
  const pillW = textWidth(`${league} league`, 11) + 36;
  const nameX = PAD + 86;
  let body = `
<rect width="${W}" height="${BAND}" fill="url(#band)"/><rect width="${W}" height="${BAND}" fill="url(#dots)"/>
${avatar}
<text x="${nameX}" y="46" font-size="19" font-weight="800" fill="#ffffff">${esc(name.length > 20 ? `${name.slice(0, 19)}…` : name)}</text>
<text x="${nameX}" y="66" font-size="12" font-weight="600" fill="#ffffff" fill-opacity="0.88">@${esc(e.displayLogin)} · ${esc(e.title)} · Level ${e.level}</text>
<rect x="${nameX}" y="78" width="${pillW}" height="22" rx="11" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.45"/>
<g transform="translate(${nameX + 8} 82) scale(0.583)" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${iconMarkup(LEAGUE_ICONS[e.league])}</g>
<text x="${nameX + 27}" y="93.5" font-size="11" font-weight="800" fill="#ffffff">${esc(league)} league</text>
<text x="${W - PAD}" y="58" font-size="38" font-weight="900" text-anchor="end" fill="#ffffff">#${fmt(e.rank)}</text>
<text x="${W - PAD}" y="78" font-size="11" font-weight="600" text-anchor="end" fill="#ffffff" fill-opacity="0.88">of ${fmt(total)} on GitBuddy</text>`;

  // Pulse ring.
  const rx = PAD + 42;
  const ry = BAND + 58;
  const R = 34;
  const C = 2 * Math.PI * R;
  const frac = Math.max(0, Math.min(1, e.score / 100));
  body += `
<circle cx="${rx}" cy="${ry}" r="${R}" fill="none" stroke="${t.track}" stroke-width="8"/>
<circle cx="${rx}" cy="${ry}" r="${R}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${rx} ${ry})"/>
<text x="${rx}" y="${ry + 4}" font-size="19" font-weight="900" text-anchor="middle" fill="${t.text}">${e.score.toFixed(1)}</text>
<text x="${rx}" y="${ry + 18}" font-size="8.5" font-weight="700" letter-spacing="0.12em" text-anchor="middle" fill="${t.muted}">PULSE</text>`;

  // Stat tiles and the way to the next league.
  const x0 = PAD + 98;
  const stats: [string, number][] = [
    ["PRs", e.prs],
    ["Commits", e.commits],
    ["Reviews", e.reviews],
    ["Best streak", e.longestStreak],
  ];
  const gap = 8;
  const tw = (W - PAD - x0 - gap * (stats.length - 1)) / stats.length;
  // Without the stat tiles, the progress bar moves up next to the ring.
  const barY = prefs.stats ? BAND + 84 : BAND + 46;
  if (prefs.stats) stats.forEach(([label, value], i) => {
    const x = x0 + i * (tw + gap);
    body += `
<rect x="${x}" y="${BAND + 20}" width="${tw}" height="50" rx="10" fill="${t.panel}"/>
<text x="${x + tw / 2}" y="${BAND + 44}" font-size="16" font-weight="800" text-anchor="middle" fill="${t.text}">${short(value)}</text>
<text x="${x + tw / 2}" y="${BAND + 60}" font-size="9.5" font-weight="600" text-anchor="middle" fill="${t.muted}">${label}</text>`;
  });
  const barW = W - PAD - x0;
  // Progress through the current league, towards the next one.
  const floor = next ? LEAGUE_MIN[e.league] : 0;
  const prog = next ? Math.max(0.03, Math.min(1, (e.score - floor) / Math.max(1, next.min - floor))) : 1;
  body += `
<rect x="${x0}" y="${barY}" width="${barW}" height="7" rx="3.5" fill="${t.track}"/>
<rect x="${x0}" y="${barY}" width="${(barW * prog).toFixed(1)}" height="7" rx="3.5" fill="${color}"/>
<text x="${x0}" y="${barY + 22}" font-size="10.5" font-weight="600" fill="${t.muted}">${
    next ? `${next.gap.toFixed(1)} Pulse to ${esc(LEAGUE_LABELS[next.league])}` : "Top league: Supernova"
  }</text>`;

  // Badges: up to ten patches in one row, the ones the user picked, in their order.
  const picked = prefs.badges
    ? prefs.badges.map((id) => e.badges.find((b) => b.id === id)).filter((b): b is Badge => !!b)
    : e.badges;
  let y = BAND + 136;
  if (prefs.badges && picked.length === 0) {
    // The user hid every badge: end the card after the Pulse row.
    y = BAND + 120;
    const height = y + 40;
    body += footer(t, height);
    return frame(height, t, `@${e.displayLogin}: #${e.rank} on GitBuddy, Pulse ${e.score.toFixed(1)}, ${league}`, band(bandFrom, bandTo), body);
  }
  body += `
<text x="${PAD}" y="${y}" font-size="10" font-weight="700" letter-spacing="0.1em" fill="${t.muted}">BADGES · ${picked.length}</text>`;
  y += 10;
  if (picked.length === 0) {
    body += `<text x="${PAD}" y="${y + 18}" font-size="12" fill="${t.muted}">No badges yet. Open a pull request to earn your first.</text>`;
    y += 30;
  } else {
    const shown = picked.slice(0, 10);
    const step = (W - 2 * PAD) / 10;
    shown.forEach((b, i) => {
      body += medal(b, PAD + step * i + step / 2, y + 20, 16, `b${i}`);
    });
    y += 46;
  }

  const height = y + 40;
  body += footer(t, height);

  return frame(height, t, `@${e.displayLogin}: #${e.rank} on GitBuddy, Pulse ${e.score.toFixed(1)}, ${league}`, band(bandFrom, bandTo), body);
}

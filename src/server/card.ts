/**
 * The GitBuddy rank card as an SVG image, for GitHub profile READMEs (D-018).
 * Pure: the caller fetches data and the avatar.
 *
 * GitHub serves README images through its image proxy, which blocks images
 * nested inside an SVG, so the avatar must come in as a data: URI.
 */
import { iconMarkup } from "./icons.js";
import { LEAGUE_COLORS, LEAGUE_ICONS, LEAGUE_LABELS, type Badge, type BadgeTier } from "./scoring.js";
import type { RankedEntry } from "./leaderboard.js";

export type CardTheme = "dark" | "light";

const THEMES = {
  dark: { bg: "#0d1117", panel: "#161b22", border: "#30363d", text: "#e6edf3", muted: "#8b949e", brand: "#ff8a5c" },
  light: { bg: "#ffffff", panel: "#f6f8fa", border: "#d0d7de", text: "#1f2328", muted: "#656d76", brand: "#e24a12" },
} as const;

/** Medal colours per tier: ring/icon, fill. */
const TIERS: Record<CardTheme, Record<BadgeTier, { ring: string; fill: string }>> = {
  dark: { 1: { ring: "#e0904f", fill: "#3a2414" }, 2: { ring: "#b6c0cc", fill: "#262b33" }, 3: { ring: "#f5c33b", fill: "#3a2f0a" } },
  light: { 1: { ring: "#b4622a", fill: "#f8e6d6" }, 2: { ring: "#6e7987", fill: "#eceff3" }, 3: { ring: "#b98500", fill: "#fff1c2" } },
};

/** A round badge medal centred on (cx, cy) with the badge's icon. */
function medal(b: Badge, cx: number, cy: number, theme: CardTheme, r = 13): string {
  const c = TIERS[theme][b.tier];
  const scale = (r * 1.1) / 24;
  const o = r * 0.55;
  return `<g><title>${esc(`${b.label}: ${b.description}`)}</title><circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.fill}" stroke="${c.ring}" stroke-width="2"/><g transform="translate(${cx - o} ${cy - o}) scale(${scale.toFixed(3)})" fill="none" stroke="${c.ring}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${iconMarkup(b.icon)}</g></g>`;
}

const W = 480;
const PAD = 24;
const FONT = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Rough text width for an 11px semibold sans font. */
const textWidth = (s: string, size = 11) => s.length * size * 0.6;

function frame(height: number, t: (typeof THEMES)[CardTheme], title: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff5a1f"/><stop offset="1" stop-color="#2449e0"/></linearGradient>
<clipPath id="c"><rect width="${W}" height="${height}" rx="14"/></clipPath>
</defs>
<rect x="0.5" y="0.5" width="${W - 1}" height="${height - 1}" rx="14" fill="${t.bg}" stroke="${t.border}"/>
<rect width="${W}" height="4" fill="url(#g)" clip-path="url(#c)"/>
<g font-family="${FONT}">${body}</g>
</svg>`;
}

export function renderCard(
  data: { entry: RankedEntry; total: number } | null,
  opts: { login: string; avatar: string | null; theme?: CardTheme },
): string {
  const t = THEMES[opts.theme ?? "dark"];
  if (!data) {
    const body = `
<text x="${PAD}" y="44" font-size="13" font-weight="600" fill="${t.brand}">GitBuddy Pulse</text>
<text x="${PAD}" y="74" font-size="18" font-weight="700" fill="${t.text}">@${esc(opts.login)} isn't on the board yet</text>
<text x="${PAD}" y="100" font-size="12" fill="${t.muted}">Check your rank at gitbuddy-project.vercel.app/leaderboard</text>`;
    return frame(124, t, `@${opts.login} isn't on the GitBuddy leaderboard yet`, body);
  }

  const { entry: e, total } = data;
  const league = LEAGUE_LABELS[e.league];
  const color = LEAGUE_COLORS[e.league];
  const name = e.name || e.displayLogin;

  const avatar = opts.avatar
    ? `<clipPath id="a"><circle cx="${PAD + 28}" cy="54" r="28"/></clipPath><image href="${opts.avatar}" x="${PAD}" y="26" width="56" height="56" clip-path="url(#a)"/>`
    : `<circle cx="${PAD + 28}" cy="54" r="28" fill="${t.panel}" stroke="${t.border}"/><text x="${PAD + 28}" y="61" font-size="20" font-weight="700" text-anchor="middle" fill="${t.muted}">${esc(e.displayLogin[0]?.toUpperCase() ?? "?")}</text>`;

  // Header: avatar, name, rank.
  let body = `${avatar}
<text x="${PAD + 70}" y="50" font-size="17" font-weight="700" fill="${t.text}">${esc(name.length > 24 ? `${name.slice(0, 23)}…` : name)}</text>
<text x="${PAD + 70}" y="70" font-size="12" fill="${t.muted}">@${esc(e.displayLogin)} · ${esc(e.title)} · Level ${e.level}</text>
<text x="${W - PAD}" y="52" font-size="30" font-weight="800" text-anchor="end" fill="${t.text}">#${fmt(e.rank)}</text>
<text x="${W - PAD}" y="70" font-size="11" text-anchor="end" fill="${t.muted}">of ${fmt(total)} on GitBuddy</text>`;

  // Pulse and league.
  const pill = textWidth(league, 11) + 38;
  body += `
<rect x="${PAD}" y="98" width="${W - 2 * PAD}" height="54" rx="10" fill="${t.panel}"/>
<text x="${PAD + 14}" y="119" font-size="10" font-weight="600" letter-spacing="0.08em" fill="${t.muted}">PULSE</text>
<text x="${PAD + 14}" y="142" font-size="22" font-weight="800" fill="${t.text}">${e.score.toFixed(1)}<tspan font-size="12" font-weight="500" fill="${t.muted}"> / 100</tspan></text>
<rect x="${PAD + 130}" y="114" width="${pill}" height="22" rx="11" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-opacity="0.5"/>
<g transform="translate(${PAD + 139} 118) scale(0.583)" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${iconMarkup(LEAGUE_ICONS[e.league])}</g>
<text x="${PAD + 130 + 26}" y="129" font-size="11" font-weight="700" fill="${color}">${esc(league)}</text>`;

  // Four stats on the right of the Pulse panel.
  const stats: [string, number][] = [
    ["PRs", e.prs],
    ["Commits", e.commits],
    ["Reviews", e.reviews],
    ["Streak", e.longestStreak],
  ];
  const statX0 = PAD + 130 + pill + 18;
  const statW = (W - PAD - 14 - statX0) / stats.length;
  stats.forEach(([label, value], i) => {
    const x = statX0 + statW * i + statW / 2;
    body += `
<text x="${x}" y="125" font-size="14" font-weight="700" text-anchor="middle" fill="${t.text}">${fmt(value)}</text>
<text x="${x}" y="141" font-size="10" text-anchor="middle" fill="${t.muted}">${label}</text>`;
  });

  // Badges: up to nine medals with their names, three to a row.
  let y = 176;
  body += `
<text x="${PAD}" y="${y}" font-size="10" font-weight="600" letter-spacing="0.08em" fill="${t.muted}">BADGES · ${e.badges.length}</text>`;
  y += 12;
  if (e.badges.length === 0) {
    body += `<text x="${PAD}" y="${y + 14}" font-size="12" fill="${t.muted}">No badges yet. Open a pull request to earn your first.</text>`;
    y += 24;
  } else {
    const shown = e.badges.slice(0, 9);
    const colW = (W - 2 * PAD) / 3;
    shown.forEach((b, i) => {
      const x = PAD + colW * (i % 3);
      const cy = y + 16 + Math.floor(i / 3) * 36;
      const label = b.label.length > 18 ? `${b.label.slice(0, 17)}…` : b.label;
      body += `
${medal(b, x + 14, cy, opts.theme ?? "dark")}
<text x="${x + 34}" y="${cy + 4}" font-size="11" font-weight="600" fill="${t.text}">${esc(label)}</text>`;
    });
    y += Math.ceil(shown.length / 3) * 36;
  }

  const height = y + 44;
  body += `
<line x1="${PAD}" y1="${height - 30}" x2="${W - PAD}" y2="${height - 30}" stroke="${t.border}"/>
<text x="${PAD}" y="${height - 12}" font-size="10" fill="${t.muted}">gitbuddy-project.vercel.app/leaderboard</text>
<text x="${W - PAD}" y="${height - 12}" font-size="10" text-anchor="end" fill="${t.muted}">Last 12 months · updated on each check</text>`;

  return frame(height, t, `@${e.displayLogin}: #${e.rank} on GitBuddy, Pulse ${e.score.toFixed(1)}, ${league}`, body);
}

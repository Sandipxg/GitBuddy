/**
 * GitHub Wrap link previews (T-050): a small saved summary of someone's year
 * and the 1200×627 Paper-theme image LinkedIn, X and WhatsApp show for
 * /wrap/<login> links. Pure: no I/O.
 */
import type { ArchetypeId, Wrap } from "./wrapData.js";

export interface WrapSnapshot {
  login: string;
  name: string | null;
  /** GitHub avatar (avatars.githubusercontent.com only). */
  avatarUrl: string | null;
  year: number;
  partial: boolean;
  total: number;
  activeDays: number;
  longestStreak: number;
  prs: number;
  reviews: number;
  repos: number;
  busiestMonth: number;
  language: { name: string; color: string } | null;
  archetype: { id: ArchetypeId; title: string };
}

export function toSnapshot(w: Wrap): WrapSnapshot {
  return {
    login: w.login,
    name: w.name,
    avatarUrl: w.avatarUrl,
    year: w.year,
    partial: w.partial,
    total: w.total,
    activeDays: w.activeDays,
    longestStreak: w.longestStreak,
    prs: w.prs,
    reviews: w.reviews,
    repos: w.reposContributed,
    busiestMonth: w.busiestMonth,
    language: w.languages[0] ? { name: w.languages[0].name, color: w.languages[0].color } : null,
    archetype: { id: w.archetype.id, title: w.archetype.title },
  };
}

const ARCHETYPES: ArchetypeId[] = ["quiet", "reviewer", "explorer", "machine", "weekend", "hunter", "starter", "builder"];
const nat = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);

/** A stored snapshot, checked field by field (null when anything is off). */
export function parseSnapshot(raw: unknown): WrapSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const login = str(o.login, 39);
  const year = nat(o.year);
  const arch = o.archetype as Record<string, unknown> | undefined;
  const lang = o.language as Record<string, unknown> | null | undefined;
  const nums = ["total", "activeDays", "longestStreak", "prs", "reviews", "repos", "busiestMonth"].map((k) => nat(o[k]));
  if (!login || !year || nums.some((n) => n === null) || !arch || !ARCHETYPES.includes(arch.id as ArchetypeId) || !str(arch.title, 60)) return null;
  const [total, activeDays, longestStreak, prs, reviews, repos, busiestMonth] = nums as number[];
  const langName = lang ? str(lang.name, 40) : null;
  const langColor = lang && typeof lang.color === "string" && /^#[0-9a-f]{3,8}$/i.test(lang.color) ? lang.color : "#8b8b99";
  return {
    login,
    name: str(o.name, 100),
    avatarUrl: typeof o.avatarUrl === "string" && o.avatarUrl.startsWith("https://avatars.githubusercontent.com/") && o.avatarUrl.length < 300 ? o.avatarUrl : null,
    year,
    partial: o.partial === true,
    total,
    activeDays,
    longestStreak,
    prs,
    reviews,
    repos,
    busiestMonth: Math.min(11, busiestMonth),
    language: langName ? { name: langName, color: langColor } : null,
    archetype: { id: arch.id as ArchetypeId, title: arch.title as string },
  };
}

const INK = "#141418";
const PAPER = "#fbf6ee";
const ORANGE = "#ff5a1f";
const YELLOW = "#ffd84a";
const MUTED = "#4a4a55";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const fmt = (n: number) => n.toLocaleString("en-US");
/** Shrinks a font size so `text` fits `width` (Onest averages ~0.56em a character). */
const fit = (text: string, size: number, width: number, per = 0.56) => Math.min(size, Math.floor(width / Math.max(1, text.length * per)));

const FLAME = "M50 4C62 26 86 40 86 70a36 36 0 0 1-72 0c0-14 8-24 14-30 0 10 4 18 12 22C38 44 40 22 50 4Z";

/** GitBuddy logo (3×3 contribution grid on an orange tile) and wordmark. */
function brand(x: number, y: number): string {
  const o = [0.35, 0.6, 1, 0.6, 1, 0.45, 1, 0.45, 0.8];
  const cells = o.map((op, i) => `<rect x="${x + 8 + (i % 3) * 8.5}" y="${y + 8 + Math.floor(i / 3) * 8.5}" width="7" height="7" rx="1.8" fill="#fff" opacity="${op}"/>`).join("");
  return `<g><rect x="${x + 3}" y="${y + 3}" width="40" height="40" rx="10" fill="${INK}"/><rect x="${x}" y="${y}" width="40" height="40" rx="10" fill="${ORANGE}" stroke="${INK}" stroke-width="2.5"/>${cells}<text x="${x + 50}" y="${y + 29}" font-size="26" font-weight="900" fill="${INK}">Git<tspan fill="${ORANGE}">Buddy</tspan></text></g>`;
}

function squares(): string {
  const list: [number, number, number, string, number][] = [
    [566, 44, 26, ORANGE, 12], [1140, 120, 22, YELLOW, -14], [400, 560, 22, "#39d353", 18], [606, 470, 18, "#7c4ae6", -8], [1150, 560, 16, "#4cc9f0", 10],
  ];
  return list
    .map(([x, y, s, c, r]) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="5" fill="${c}" stroke="${INK}" stroke-width="3" transform="rotate(${r} ${x + s / 2} ${y + s / 2})"/>`)
    .join("");
}

/** Splits a title into at most two lines of about `max` characters. */
function twoLines(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const words = text.split(" ");
  let a = "";
  let i = 0;
  while (i < words.length && (a + " " + words[i]).trim().length <= max) a = (a + " " + words[i++]).trim();
  const b = words.slice(i).join(" ");
  return [a || text.slice(0, max), b.length > max + 4 ? `${b.slice(0, max + 1)}…` : b].filter(Boolean);
}

/** One portrait story page (220×292) for the preview's fan. */
function page(x: number, y: number, rot: number, n: number, total: number, sticker: string, body: string, fill = "#fbf6ee"): string {
  const W = 220;
  const H = 292;
  const bar = Array.from({ length: total }, (_, i) => {
    const w = (W - 28 - (total - 1) * 3) / total;
    return `<rect x="${14 + i * (w + 3)}" y="12" width="${w}" height="4" rx="2" fill="${i <= n ? ORANGE : "#e4dbcf"}"/>`;
  }).join("");
  return `<g transform="translate(${x} ${y}) rotate(${rot} ${W / 2} ${H / 2})">
<rect x="7" y="7" width="${W}" height="${H}" rx="18" fill="${INK}"/>
<rect width="${W}" height="${H}" rx="18" fill="${fill}" stroke="${INK}" stroke-width="3"/>
<clipPath id="pg${n}"><rect width="${W}" height="${H}" rx="18"/></clipPath>
<g clip-path="url(#pg${n})"><rect width="${W}" height="${H}" fill="url(#dots)"/>${body}</g>
${bar}
<g transform="rotate(-4 50 36)"><rect x="14" y="26" width="${sticker.length * 8.4 + 18}" height="22" rx="6" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/><text x="23" y="42" font-size="11" font-weight="900" fill="${INK}" letter-spacing="0.8">${esc(sticker.toUpperCase())}</text></g>
</g>`;
}

const BURST = "110,70 122,112 160,92 140,130 182,140 140,152 162,192 122,172 110,214 98,172 58,192 80,152 38,140 80,130 60,92 98,112";

/** The link-preview image: a fan of story pages, so it is clear the Wrap is a story of many pages. */
export function renderWrapImage(snap: WrapSnapshot | null, opts: { login: string; year: number; avatar: string | null; pages?: number }): string {
  const login = snap?.login ?? opts.login;
  const year = snap?.year ?? opts.year;
  // Story pages: 7 always, plus top repos and language when there is data, plus GitBuddy badges and match.
  const total = opts.pages ?? (snap ? 9 + (snap.repos > 0 ? 1 : 0) + (snap.language ? 1 : 0) : 11);
  const totalLabel = opts.pages || snap ? `${total} pages` : "10+ pages";
  const head = `@${login}`;
  const headSize = fit(head, 46, 262, 0.62);
  const avatar = opts.avatar
    ? `<clipPath id="av"><circle cx="100" cy="206" r="40"/></clipPath><circle cx="104" cy="210" r="50" fill="${INK}"/><circle cx="100" cy="206" r="50" fill="${ORANGE}" stroke="${INK}" stroke-width="3"/><image href="${opts.avatar}" x="60" y="166" width="80" height="80" clip-path="url(#av)"/><circle cx="100" cy="206" r="40" fill="none" stroke="${INK}" stroke-width="3"/>`
    : `<circle cx="104" cy="210" r="50" fill="${INK}"/><circle cx="100" cy="206" r="50" fill="${ORANGE}" stroke="${INK}" stroke-width="3"/><text x="100" y="222" font-size="44" font-weight="900" fill="#fff" text-anchor="middle">${esc(login[0]?.toUpperCase() ?? "?")}</text>`;

  const totalTxt = snap ? fmt(snap.total) : "???";
  const totalSize = fit(totalTxt, 54, 170, 0.66);
  const streak = snap ? fmt(snap.longestStreak) : "??";
  const month = snap ? MONTHS[snap.busiestMonth] : "???";
  const typeLines = twoLines(snap ? snap.archetype.title : "The ???", 14);
  const bars = [0.5, 0.62, 0.8, 0.55, 0.66, 0.6, 0.3, 0.5, 0.75, 1, 0.58, 0.45]
    .map((h, i) => {
      const top = snap && i === snap.busiestMonth;
      const bh = top ? 90 : Math.round(90 * (snap ? Math.min(0.85, h) : 0.55));
      return `<rect x="${24 + i * 14.5}" y="${210 - bh}" width="11" height="${bh}" rx="3" fill="${top ? ORANGE : "#fff"}" stroke="${INK}" stroke-width="2"/>`;
    })
    .join("");
  const flames = [0, 36, 72, 108, 144, 180]
    .map((fx, i) => `<g transform="translate(${fx - 16} ${220 - (i % 2 ? 14 : 0)}) scale(0.52 ${i % 2 ? 0.86 : 0.72})"><path d="${FLAME}" fill="${i % 2 ? YELLOW : ORANGE}" stroke="${INK}" stroke-width="5"/></g>`)
    .join("");

  const pages = [
    page(436, 176, -8, 1, total, "Big number", `<polygon points="${BURST}" fill="${YELLOW}"/><text x="110" y="108" font-size="15" font-weight="700" fill="${MUTED}" text-anchor="middle">In ${year} you made</text><text x="114" y="${150 + totalSize / 3}" font-size="${totalSize}" font-weight="900" fill="${ORANGE}" text-anchor="middle">${esc(totalTxt)}</text><text x="110" y="${146 + totalSize / 3}" font-size="${totalSize}" font-weight="900" fill="${INK}" text-anchor="middle">${esc(totalTxt)}</text><text x="110" y="196" font-size="15" font-weight="800" fill="${INK}" text-anchor="middle">contributions</text>`),
    page(616, 118, -3, 3, total, "On fire", `<rect width="220" height="292" fill="url(#heat)"/>${flames}<g transform="translate(86 62) scale(0.48)"><path d="${FLAME}" fill="${ORANGE}" stroke="${INK}" stroke-width="8"/><g transform="translate(18 26) scale(0.64)"><path d="${FLAME}" fill="${YELLOW}" stroke="${INK}" stroke-width="10"/></g></g><text x="114" y="170" font-size="58" font-weight="900" fill="${INK}" text-anchor="middle">${esc(streak)}</text><text x="110" y="166" font-size="58" font-weight="900" fill="${ORANGE}" stroke="${INK}" stroke-width="2.5" text-anchor="middle">${esc(streak)}</text><text x="110" y="194" font-size="15" font-weight="800" fill="${INK}" text-anchor="middle">days in a row</text>`),
    page(794, 152, 3, 4, total, "Peak season", `<text x="22" y="92" font-size="14" font-weight="700" fill="#c2380a">Your busiest month</text><text x="22" y="124" font-size="${fit(month, 32, 176, 0.62)}" font-weight="900" fill="${INK}">${esc(month)}</text>${bars}`),
    page(962, 204, 8, total - 1, total, "This is you", `<circle cx="110" cy="112" r="34" fill="${YELLOW}" stroke="${INK}" stroke-width="3"/><path d="M96 100l10 26 20-30" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${typeLines
      .map((l, i) => `<text x="110" y="${180 + i * 26}" font-size="${fit(l, 22, 186, 0.6)}" font-weight="900" fill="${INK}" text-anchor="middle">${esc(l)}</text>`)
      .join("")}`),
  ];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="627" viewBox="0 0 1200 627" font-family="Onest">
<defs>
<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.8" fill="#d9cfc2"/></pattern>
<linearGradient id="heat" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#fbf6ee"/><stop offset="1" stop-color="#ffc58f"/></linearGradient>
</defs>
<rect width="1200" height="627" fill="${PAPER}"/>
<rect width="1200" height="627" fill="url(#dots)"/>
${squares()}
<g transform="rotate(-4 150 66)"><rect x="52" y="44" width="250" height="46" rx="12" fill="${INK}"/><rect x="46" y="38" width="250" height="46" rx="12" fill="${YELLOW}" stroke="${INK}" stroke-width="3"/><text x="171" y="70" font-size="21" font-weight="900" fill="${INK}" text-anchor="middle" letter-spacing="1.5">GITHUB WRAP ${year}</text></g>
${avatar}
<text x="168" y="${196 + headSize / 3}" font-size="${headSize}" font-weight="900" fill="${YELLOW}">${esc(head)}</text>
<text x="164" y="${192 + headSize / 3}" font-size="${headSize}" font-weight="900" fill="${INK}">${esc(head)}</text>
<text x="166" y="${236}" font-size="18" font-weight="700" fill="${MUTED}">${year} on GitHub, wrapped</text>
<text x="52" y="340" font-size="40" font-weight="900" fill="${INK}">A story in</text>
<text x="56" y="392" font-size="40" font-weight="900" fill="${ORANGE}">${totalLabel}</text>
<text x="52" y="388" font-size="40" font-weight="900" fill="${INK}">${totalLabel}</text>
<text x="52" y="436" font-size="20" font-weight="600" fill="${MUTED}">Tap the link to play it.</text>
${brand(52, 520)}
<text x="52" y="600" font-size="17" font-weight="600" fill="${MUTED}">Sign in with GitHub to get yours</text>
${pages.join("\n")}
</svg>`;
}

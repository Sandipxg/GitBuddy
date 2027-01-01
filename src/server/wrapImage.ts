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

function bit(x: number, y: number, s: number): string {
  return `<g transform="translate(${x} ${y}) scale(${s})">
<ellipse cx="50" cy="106" rx="26" ry="5" fill="rgba(0,0,0,0.18)"/>
<rect x="34" y="84" width="10" height="16" rx="5" fill="#e0431a" stroke="${INK}" stroke-width="2.5"/>
<rect x="56" y="84" width="10" height="16" rx="5" fill="#e0431a" stroke="${INK}" stroke-width="2.5"/>
<rect x="2" y="40" width="18" height="9" rx="4.5" fill="#e0431a" stroke="${INK}" stroke-width="2.5" transform="rotate(40 20 44)"/>
<rect x="80" y="40" width="18" height="9" rx="4.5" fill="#e0431a" stroke="${INK}" stroke-width="2.5" transform="rotate(-40 80 44)"/>
<line x1="50" y1="16" x2="50" y2="5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
<rect x="44" y="0" width="12" height="12" rx="3.5" fill="#39d353" stroke="${INK}" stroke-width="2.5"/>
<rect x="16" y="14" width="68" height="74" rx="20" fill="#ff5b1f" stroke="${INK}" stroke-width="3.5"/>
<rect x="24" y="20" width="26" height="8" rx="4" fill="rgba(255,255,255,0.35)"/>
<ellipse cx="37" cy="44" rx="7" ry="8.5" fill="#fff"/><ellipse cx="63" cy="44" rx="7" ry="8.5" fill="#fff"/>
<circle cx="38.5" cy="45.5" r="4" fill="${INK}"/><circle cx="64.5" cy="45.5" r="4" fill="${INK}"/>
<circle cx="27" cy="55" r="4" fill="#ffb3c1"/><circle cx="73" cy="55" r="4" fill="#ffb3c1"/>
<path d="M42 56q8 9 16 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
</g>`;
}

const FLAME = "M50 4C62 26 86 40 86 70a36 36 0 0 1-72 0c0-14 8-24 14-30 0 10 4 18 12 22C38 44 40 22 50 4Z";

function tile(x: number, y: number, w: number, h: number, fill: string, value: string, label: string, flame = false): string {
  const size = fit(value, 50, w - 40, 0.62);
  return `<g>
<rect x="${x + 6}" y="${y + 6}" width="${w}" height="${h}" rx="18" fill="${INK}"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${fill}" stroke="${INK}" stroke-width="3"/>
${flame ? `<g transform="translate(${x + w - 52} ${y + 14}) scale(0.34)"><path d="${FLAME}" fill="${ORANGE}" stroke="${INK}" stroke-width="8"/><g transform="translate(18 26) scale(0.64)"><path d="${FLAME}" fill="${YELLOW}" stroke="${INK}" stroke-width="10"/></g></g>` : ""}
<text x="${x + 20}" y="${y + 20 + size}" font-size="${size}" font-weight="900" fill="${INK}">${esc(value)}</text>
<text x="${x + 20}" y="${y + h - 20}" font-size="17" font-weight="700" fill="${MUTED}" letter-spacing="1">${esc(label.toUpperCase())}</text>
</g>`;
}

/** GitBuddy logo (3×3 contribution grid on an orange tile) and wordmark. */
function brand(x: number, y: number): string {
  const o = [0.35, 0.6, 1, 0.6, 1, 0.45, 1, 0.45, 0.8];
  const cells = o.map((op, i) => `<rect x="${x + 8 + (i % 3) * 8.5}" y="${y + 8 + Math.floor(i / 3) * 8.5}" width="7" height="7" rx="1.8" fill="#fff" opacity="${op}"/>`).join("");
  return `<g><rect x="${x + 3}" y="${y + 3}" width="40" height="40" rx="10" fill="${INK}"/><rect x="${x}" y="${y}" width="40" height="40" rx="10" fill="${ORANGE}" stroke="${INK}" stroke-width="2.5"/>${cells}<text x="${x + 50}" y="${y + 29}" font-size="26" font-weight="900" fill="${INK}">Git<tspan fill="${ORANGE}">Buddy</tspan></text></g>`;
}

function squares(): string {
  const list: [number, number, number, string, number][] = [
    [566, 44, 26, ORANGE, 12], [1140, 120, 22, YELLOW, -14], [48, 560, 24, "#39d353", 18], [606, 470, 18, "#7c4ae6", -8], [1150, 560, 16, "#4cc9f0", 10],
  ];
  return list
    .map(([x, y, s, c, r]) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="5" fill="${c}" stroke="${INK}" stroke-width="3" transform="rotate(${r} ${x + s / 2} ${y + s / 2})"/>`)
    .join("");
}

/** The link-preview image: the year's headline numbers, or a teaser when nothing is saved yet. */
export function renderWrapImage(snap: WrapSnapshot | null, opts: { login: string; year: number; avatar: string | null }): string {
  const login = snap?.login ?? opts.login;
  const year = snap?.year ?? opts.year;
  const head = `@${login}`;
  const headSize = fit(head, 56, 430, 0.62);
  const total = snap ? fmt(snap.total) : "???";
  const totalSize = fit(total, 170, 540, 0.66);
  const avatar = opts.avatar
    ? `<clipPath id="av"><circle cx="112" cy="168" r="44"/></clipPath><circle cx="116" cy="172" r="56" fill="${INK}"/><circle cx="112" cy="168" r="56" fill="${ORANGE}" stroke="${INK}" stroke-width="3"/><image href="${opts.avatar}" x="68" y="124" width="88" height="88" clip-path="url(#av)"/><circle cx="112" cy="168" r="44" fill="none" stroke="${INK}" stroke-width="3"/>`
    : `<circle cx="116" cy="172" r="56" fill="${INK}"/><circle cx="112" cy="168" r="56" fill="${ORANGE}" stroke="${INK}" stroke-width="3"/><text x="112" y="186" font-size="48" font-weight="900" fill="#fff" text-anchor="middle">${esc(login[0]?.toUpperCase() ?? "?")}</text>`;
  const tiles = snap
    ? [
        tile(660, 150, 240, 150, "#fff", fmt(snap.activeDays), "Active days"),
        tile(930, 150, 220, 150, YELLOW, `${fmt(snap.longestStreak)}d`, "Longest streak", true),
        tile(660, 330, 240, 150, "#e6ffe9", fmt(snap.prs), "Pull requests"),
        tile(930, 330, 220, 150, "#fff", fmt(snap.reviews), "Reviews"),
      ]
    : [
        tile(660, 150, 240, 150, "#fff", "??", "Biggest day"),
        tile(930, 150, 220, 150, YELLOW, "??d", "Longest streak", true),
        tile(660, 330, 240, 150, "#e6ffe9", "??", "Top language"),
        tile(930, 330, 220, 150, "#fff", "???", "Developer type"),
      ];
  const type = snap ? snap.archetype.title : "10 slides · tap to play";
  const typeSize = fit(type, 24, 420, 0.58);
  const typeW = Math.min(470, Math.round(type.length * typeSize * 0.6 + 44));
  const sub = snap
    ? `contributions${snap.partial ? " so far" : ""}${snap.language ? ` · mostly ${snap.language.name}` : ""} · busiest in ${MONTHS[snap.busiestMonth]}`
    : "contributions, a streak and a developer type";
  const subSize = fit(sub, 22, 580, 0.52);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="627" viewBox="0 0 1200 627" font-family="Onest">
<defs><pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.8" fill="#d9cfc2"/></pattern></defs>
<rect width="1200" height="627" fill="${PAPER}"/>
<rect width="1200" height="627" fill="url(#dots)"/>
${squares()}
<g transform="rotate(-4 150 66)"><rect x="52" y="44" width="250" height="46" rx="12" fill="${INK}"/><rect x="46" y="38" width="250" height="46" rx="12" fill="${YELLOW}" stroke="${INK}" stroke-width="3"/><text x="171" y="70" font-size="21" font-weight="900" fill="${INK}" text-anchor="middle" letter-spacing="1.5">GITHUB WRAP ${year}</text></g>
${avatar}
<text x="190" y="${160 + headSize / 3}" font-size="${headSize}" font-weight="900" fill="${YELLOW}">${esc(head)}</text>
<text x="186" y="${156 + headSize / 3}" font-size="${headSize}" font-weight="900" fill="${INK}">${esc(head)}</text>
<text x="190" y="${204 + headSize / 3}" font-size="26" font-weight="700" fill="${MUTED}">${year} on GitHub, wrapped</text>
<text x="66" y="${262 + totalSize * 0.8}" font-size="${totalSize}" font-weight="900" fill="${ORANGE}">${esc(total)}</text>
<text x="58" y="${254 + totalSize * 0.8}" font-size="${totalSize}" font-weight="900" fill="${INK}">${esc(total)}</text>
<text x="60" y="${300 + totalSize * 0.8}" font-size="${subSize}" font-weight="700" fill="${MUTED}">${esc(sub)}</text>
<g><rect x="66" y="526" width="${typeW}" height="54" rx="27" fill="${INK}"/><rect x="60" y="520" width="${typeW}" height="54" rx="27" fill="${ORANGE}" stroke="${INK}" stroke-width="3"/><text x="${60 + typeW / 2}" y="${547 + typeSize / 3}" font-size="${typeSize}" font-weight="800" fill="#fff" text-anchor="middle">${esc(type)}</text></g>
${tiles.join("\n")}
${bit(1040, 470, 1.05)}
${brand(660, 562)}
<text x="864" y="590" font-size="17" font-weight="600" fill="${MUTED}">Sign in with GitHub to get yours</text>
</svg>`;
}

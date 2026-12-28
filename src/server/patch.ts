/**
 * Badge art: embroidered patches (D-023). One SVG string per badge, shared by
 * the web app and the server-rendered README card so they always match.
 *
 * Tiers get richer as they go up:
 *  - Bronze: a plain fabric patch with a copper stitched border.
 *  - Silver: satin silver border with a sheen, outlined icon.
 *  - Gold: gold satin border, gold-thread icon, two embroidered stars.
 *  - Legendary: midnight velvet with sparkles, a shimmering rainbow border,
 *    a glowing gold icon and a crown star. The shimmer is CSS inside the SVG
 *    and stops under prefers-reduced-motion.
 *
 * Everything is drawn on a 100 × 100 grid. Text inside is fixed (no user input).
 */
import { iconMarkup, type IconName } from "./icons.js";
import type { BadgeId, BadgeTier } from "./scoring.js";

/** Fabric colour of each badge. */
export const PATCH_COLORS: Record<BadgeId, string> = {
  rank: "#ff5a1f",
  "pull-requests": "#2449e0",
  streak: "#f0541e",
  regular: "#1fa971",
  commits: "#2a2a38",
  reviews: "#7c5cff",
  repos: "#1d6fd8",
  contributions: "#2f9e55",
  "on-fire": "#f2a100",
  founder: "#2a2a38",
};

type Shape = "circle" | "square" | "octagon";
const SHAPES: Record<BadgeId, Shape> = {
  rank: "circle",
  "pull-requests": "square",
  streak: "octagon",
  regular: "circle",
  commits: "square",
  reviews: "octagon",
  repos: "circle",
  contributions: "square",
  "on-fire": "octagon",
  founder: "circle",
};

function shape(kind: Shape, r: number, attrs = ""): string {
  if (kind === "circle") return `<circle cx="50" cy="50" r="${r}" ${attrs}/>`;
  if (kind === "square") return `<rect x="${50 - r}" y="${50 - r}" width="${2 * r}" height="${2 * r}" rx="${(r * 0.36).toFixed(2)}" ${attrs}/>`;
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = ((-90 + 22.5 + i * 45) * Math.PI) / 180;
    return `${(50 + r * 1.05 * Math.cos(a)).toFixed(2)},${(50 + r * 1.05 * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return `<polygon points="${pts}" ${attrs}/>`;
}

const star = (cx: number, cy: number, r: number, fill: string, stroke = "none") => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="0.8" stroke-linejoin="round"/>`;
};

/** The icon as thread: a darker under-stroke, the thread, and fine stitch marks. */
function threadIcon(icon: IconName, color: string, under: string, width = 3.4): string {
  const g = (stroke: string, w: number, extra = "") =>
    `<g transform="translate(30 30) scale(1.6667)" fill="none" stroke="${stroke}" stroke-width="${(w / 1.6667).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${extra}>${iconMarkup(icon)}</g>`;
  return (
    g(under, width + 2.2) +
    g(color, width) +
    g("rgba(0,0,0,0.22)", 0.7, ' stroke-dasharray="0.9 1.3"')
  );
}

export interface PatchOptions {
  id: BadgeId;
  icon: IconName;
  tier: BadgeTier;
  locked?: boolean;
  /** Rendered size in px. */
  size: number;
  /** Unique prefix for gradient and pattern ids (letters, digits, dashes). */
  uid: string;
  /** Accessible title; omit for decorative use. */
  title?: string;
  /** Position when nested inside another SVG. */
  x?: number;
  y?: number;
}

const escXml = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

export function patchSvg(o: PatchOptions): string {
  const u = o.uid.replace(/[^a-zA-Z0-9-]/g, "");
  const kind = SHAPES[o.id];
  const pos = o.x !== undefined ? ` x="${o.x}" y="${o.y ?? 0}"` : "";
  const head = `<svg xmlns="http://www.w3.org/2000/svg"${pos} width="${o.size}" height="${o.size}" viewBox="-4 -4 108 108" overflow="visible" class="bp-svg bp-t${o.locked ? 0 : o.tier}"${o.title ? ` role="img" aria-label="${escXml(o.title)}"` : ' aria-hidden="true"'}>`;
  const title = o.title ? `<title>${escXml(o.title)}</title>` : "";

  if (o.locked) {
    return `${head}${title}${shape(kind, 42, 'fill="#e6e5ec"')}${shape(kind, 36, 'fill="#f5f4f8"')}${shape(kind, 39, 'fill="none" stroke="#b9b8c2" stroke-width="1.3" stroke-dasharray="2.6 2"')}<g transform="translate(30 30) scale(1.6667)" fill="none" stroke="#b9b8c2" stroke-width="1.5" stroke-dasharray="1.6 1.4" stroke-linecap="round" stroke-linejoin="round">${iconMarkup(o.icon)}</g></svg>`;
  }

  const fabricColor = o.tier === 4 ? "#17142e" : PATCH_COLORS[o.id];
  const twill = `<pattern id="${u}-tw" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height="3.2" fill="${fabricColor}"/><line x1="0" y1="0" x2="0" y2="3.2" stroke="rgba(255,255,255,0.13)" stroke-width="1.1"/></pattern>`;
  let defs = twill;
  let body = "";

  if (o.tier === 1) {
    // Bronze: plain and honest.
    body =
      shape(kind, 42, 'fill="rgba(20,20,40,0.16)" transform="translate(0 2.4)"') +
      shape(kind, 42, 'fill="#b8733a"') +
      shape(kind, 36, `fill="url(#${u}-tw)"`) +
      shape(kind, 39, 'fill="none" stroke="#7a4419" stroke-width="1.3" stroke-dasharray="2.4 1.8"') +
      threadIcon(o.icon, "#fff7ef", "rgba(0,0,0,0.25)");
  } else if (o.tier === 2) {
    // Silver: satin border with a sheen.
    defs += `<linearGradient id="${u}-m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfcfe"/><stop offset=".45" stop-color="#a7b0bd"/><stop offset=".7" stop-color="#eef1f5"/><stop offset="1" stop-color="#7d8796"/></linearGradient>`;
    body =
      shape(kind, 42, 'fill="rgba(20,20,40,0.18)" transform="translate(0 2.6)"') +
      shape(kind, 42, `fill="url(#${u}-m)"`) +
      shape(kind, 36, `fill="url(#${u}-tw)"`) +
      shape(kind, 39, 'fill="none" stroke="#5f6977" stroke-width="1.2" stroke-dasharray="2.2 1.6"') +
      shape(kind, 35.6, 'fill="none" stroke="#dfe4ea" stroke-width="1"') +
      threadIcon(o.icon, "#ffffff", "#8d97a5") +
      `<path d="M22 28 Q34 14 52 13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`;
  } else if (o.tier === 3) {
    // Gold: rich satin, gold thread, embroidered stars.
    defs +=
      `<linearGradient id="${u}-m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".3" stop-color="#e8b21a"/><stop offset=".55" stop-color="#fff0a0"/><stop offset=".8" stop-color="#c98f06"/><stop offset="1" stop-color="#8f6100"/></linearGradient>` +
      `<linearGradient id="${u}-th" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset="1" stop-color="#f2c23a"/></linearGradient>`;
    body =
      shape(kind, 42, 'fill="rgba(120,80,0,0.25)" transform="translate(0 2.8)"') +
      shape(kind, 42, `fill="url(#${u}-m)"`) +
      shape(kind, 36, `fill="url(#${u}-tw)"`) +
      shape(kind, 39.3, 'fill="none" stroke="#8f6100" stroke-width="1.1" stroke-dasharray="2 1.4"') +
      shape(kind, 35.4, 'fill="none" stroke="#ffe38a" stroke-width="1.2"') +
      threadIcon(o.icon, `url(#${u}-th)`, "#7a5200", 3.6) +
      star(20, 22, 4.2, "#fff4b8", "#8f6100") +
      star(80, 22, 4.2, "#fff4b8", "#8f6100") +
      `<path d="M22 28 Q34 14 52 13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>`;
  } else {
    // Legendary: velvet night, shimmering rainbow border, glowing gold thread, crown star.
    defs +=
      `<linearGradient id="${u}-rb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7ad9"/><stop offset=".2" stop-color="#ffd84a"/><stop offset=".4" stop-color="#7dffb0"/><stop offset=".6" stop-color="#5ad1ff"/><stop offset=".8" stop-color="#a98bff"/><stop offset="1" stop-color="#ff7ad9"/></linearGradient>` +
      `<linearGradient id="${u}-th" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffc93a"/></linearGradient>` +
      `<clipPath id="${u}-cl">${shape(kind, 42)}</clipPath>` +
      `<filter id="${u}-gl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
      `<radialGradient id="${u}-halo"><stop offset=".6" stop-color="#b48cff" stop-opacity=".55"/><stop offset="1" stop-color="#b48cff" stop-opacity="0"/></radialGradient>`;
    const sparkles = [
      [30, 30, 1.1],
      [68, 26, 0.9],
      [74, 62, 1.2],
      [28, 70, 0.9],
      [56, 76, 0.8],
      [40, 22, 0.7],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" class="bp-twinkle"/>`)
      .join("");
    body =
      `<circle cx="50" cy="50" r="54" fill="url(#${u}-halo)" class="bp-halo"/>` +
      `<g clip-path="url(#${u}-cl)"><g class="bp-spin"><rect x="-30" y="-30" width="160" height="160" fill="url(#${u}-rb)"/></g></g>` +
      shape(kind, 36, `fill="url(#${u}-tw)"`) +
      sparkles +
      shape(kind, 39.3, 'fill="none" stroke="#ffffff" stroke-width="1" stroke-dasharray="2 1.4" opacity=".85"') +
      shape(kind, 35.4, `fill="none" stroke="${PATCH_COLORS[o.id]}" stroke-width="1.6"`) +
      `<g filter="url(#${u}-gl)">${threadIcon(o.icon, `url(#${u}-th)`, "#6b4a00", 3.6)}</g>` +
      star(50, 7.5, 7, "#ffd84a", "#6b4a00");
    // A "LEGEND" ribbon where there is room to read it.
    if (o.size >= 40) {
      defs += `<linearGradient id="${u}-rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c3aed"/><stop offset=".5" stop-color="#c026d3"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>`;
      body +=
        `<path d="M14 84 L22 80 L78 80 L86 84 L78 88 L86 99 L68 95 L32 95 L14 99 L22 88 Z" fill="#4c1d95"/>` +
        `<path d="M22 80 H78 V95 H22 Z" fill="url(#${u}-rib)" stroke="#ffd84a" stroke-width="1"/>` +
        `<text x="50" y="91.2" text-anchor="middle" font-family="Tektur, Onest, Arial, sans-serif" font-weight="900" font-size="9.5" letter-spacing="1.2" fill="#fff6c4">LEGEND</text>`;
    }
  }

  const style =
    o.tier === 4
      ? `<style>.bp-spin{transform-box:fill-box;transform-origin:center;animation:bp-spin 6s linear infinite}.bp-halo{animation:bp-pulse 2.4s ease-in-out infinite}.bp-twinkle{animation:bp-tw 1.8s ease-in-out infinite}.bp-twinkle:nth-of-type(2n){animation-delay:.9s}@keyframes bp-spin{to{transform:rotate(360deg)}}@keyframes bp-pulse{50%{opacity:.55}}@keyframes bp-tw{50%{opacity:.2}}@media (prefers-reduced-motion:reduce){.bp-spin,.bp-halo,.bp-twinkle{animation:none}}</style>`
      : "";
  return `${head}${title}<defs>${defs}</defs>${style}${body}</svg>`;
}

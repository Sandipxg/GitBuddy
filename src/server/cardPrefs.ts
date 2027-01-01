/**
 * Card customization (D-028): what a user changed on their rank card.
 * Stored per login; applied by renderCard() for the page, the PNG preview and
 * README embeds. Pure: validation only.
 */
import { BADGE_FAMILIES, type BadgeId } from "./scoring.js";

export const CARD_COLORS = {
  league: { label: "League", from: "", to: "#ff5a1f" },
  orange: { label: "Orange", from: "#ffb38f", to: "#ff5a1f" },
  blue: { label: "Blue", from: "#5ad1ff", to: "#2449e0" },
  purple: { label: "Purple", from: "#c4a2ff", to: "#7c3aed" },
  green: { label: "Green", from: "#7ee2a8", to: "#178a5b" },
  pink: { label: "Pink", from: "#ff9ccf", to: "#db2777" },
  mono: { label: "Mono", from: "#55556a", to: "#141418" },
} as const;

export type CardColor = keyof typeof CARD_COLORS;

export interface CardPrefs {
  color: CardColor;
  /** Theme used when the link doesn't ask for one (`?theme=`). */
  theme: "dark" | "light";
  /** Badges to show, in order; null shows every earned badge. */
  badges: BadgeId[] | null;
  /** The four stat tiles (PRs, commits, reviews, best streak). */
  stats: boolean;
}

export const DEFAULT_CARD_PREFS: CardPrefs = { color: "league", theme: "dark", badges: null, stats: true };

const BADGE_IDS = new Set<string>(BADGE_FAMILIES.map((f) => f.id));

/** Clean, complete prefs from anything (a request body, a database row). Unknown values fall back to defaults. */
export function parseCardPrefs(raw: unknown): CardPrefs {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const color = typeof o.color === "string" && o.color in CARD_COLORS ? (o.color as CardColor) : DEFAULT_CARD_PREFS.color;
  const theme = o.theme === "light" ? "light" : "dark";
  const badges = Array.isArray(o.badges)
    ? [...new Set(o.badges.filter((b): b is BadgeId => typeof b === "string" && BADGE_IDS.has(b)))].slice(0, 10)
    : null;
  const stats = typeof o.stats === "boolean" ? o.stats : DEFAULT_CARD_PREFS.stats;
  return { color, theme, badges, stats };
}

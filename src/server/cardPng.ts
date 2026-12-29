/**
 * The rank card as a PNG, for link previews (WhatsApp, LinkedIn and X show
 * PNG or JPEG previews, never SVG). Renders the same SVG as /api/card with
 * resvg and the Onest font bundled next to this file.
 */
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const WEIGHTS = [400, 600, 700, 800, 900];
const FONT_FILES = WEIGHTS.map((w) => fileURLToPath(new URL(`./fonts/onest-${w}.ttf`, import.meta.url)));

/** A PNG of the card SVG, `width` pixels wide (1200 suits every preview). */
export function cardPng(svg: string, width = 1200): Buffer {
  const r = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "Onest", sansSerifFamily: "Onest" },
  });
  return r.render().asPng();
}

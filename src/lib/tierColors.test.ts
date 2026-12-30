import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { TierId } from "./analytics";
import { TIER_COLORS } from "./tierColors";

const TOKEN_SOURCE = readFileSync(resolve("src/styles/tokens.css"), "utf8");
const PROFILE_SOURCE = readFileSync(resolve("src/styles/profile.css"), "utf8");

const EXPECTED_TIER_COLORS: Record<TierId, string> = {
  legend: "var(--red)",
  elite: "var(--accent-green)",
  rising: "var(--blue)",
  active: "var(--amber)",
  enthusiast: "var(--text-muted)",
};

function block(source: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`${escapedSelector}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(source);
  if (!match) throw new Error(`Missing CSS block for ${selector}`);
  return match[1];
}

function variables(source: string): Record<string, string> {
  return Object.fromEntries(
    [...source.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

function resolveColor(name: string, themeVariables: Record<string, string>): string {
  const value = themeVariables[name];
  if (!value) throw new Error(`Missing CSS variable ${name}`);

  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  if (reference) return resolveColor(reference[1], themeVariables);
  if (/^#[\da-f]{6}$/i.test(value)) return value;
  throw new Error(`Unsupported color value for ${name}: ${value}`);
}

function rgb(hex: string): number[] {
  return [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
}

function luminance(channels: number[]): number {
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastOnTint(foreground: string, base: string, tint: number): number {
  const foregroundRgb = rgb(foreground);
  const tintedBackground = rgb(base).map((channel, index) => channel * (1 - tint) + foregroundRgb[index] * tint);
  const values = [luminance(foregroundRgb), luminance(tintedBackground)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function tintFor(selector: string): number {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(
    `${escapedSelector}\\s*\\{[^}]*?background:\\s*color-mix\\(in srgb, currentColor\\s+(\\d+(?:\\.\\d+)?)%, var\\(--surface-2\\)\\);`,
    "s",
  ).exec(PROFILE_SOURCE);
  if (!match) throw new Error(`Missing tier badge background tint for ${selector}`);
  return Number(match[1]) / 100;
}

describe("TIER_COLORS", () => {
  it("maps every tier to its semantic CSS color token", () => {
    expect(TIER_COLORS).toEqual(EXPECTED_TIER_COLORS);
    for (const color of Object.values(TIER_COLORS)) {
      expect(color).toMatch(/^var\(--[^)]+\)$/);
    }
  });

  it("keeps every tier at WCAG AA contrast on both theme badge backgrounds", () => {
    const rootVariables = variables(block(TOKEN_SOURCE, ":root"));
    const lightVariables = { ...rootVariables, ...variables(block(TOKEN_SOURCE, 'html[data-theme="light"]')) };
    const badgeTints = [tintFor(".badge--tier"), tintFor(".score-badge p")];

    for (const [theme, themeVariables] of [
      ["dark", rootVariables],
      ["light", lightVariables],
    ] as const) {
      const base = resolveColor("--surface-2", themeVariables);
      for (const [tier, token] of Object.entries(EXPECTED_TIER_COLORS)) {
        const reference = /^var\((--[\w-]+)\)$/.exec(token);
        if (!reference) throw new Error(`Invalid tier token for ${tier}: ${token}`);
        const foreground = resolveColor(reference[1], themeVariables);

        for (const tint of badgeTints) {
          expect(
            contrastOnTint(foreground, base, tint),
            `${theme} ${tier} tier at ${Math.round(tint * 100)}% tint`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import { ICONS, iconMarkup, type IconName } from "./icons";
import { BADGE_FAMILIES, LEAGUE_ICONS } from "./scoring";

describe("icons", () => {
  it("covers every badge family icon", () => {
    for (const family of BADGE_FAMILIES) {
      expect(Object.hasOwn(ICONS, family.icon)).toBe(true);
    }
  });

  it("covers every league icon and lock", () => {
    for (const icon of Object.values(LEAGUE_ICONS)) {
      expect(Object.hasOwn(ICONS, icon)).toBe(true);
    }
    expect(Object.hasOwn(ICONS, "lock")).toBe(true);
  });

  it("renders one inner SVG element per shape without a wrapping <svg", () => {
    for (const [name, shapes] of Object.entries(ICONS)) {
      const markup = iconMarkup(name as IconName);
      expect(markup.match(/<[a-z]+\s/g)?.length).toBe(shapes.length);
      expect(markup).not.toContain("<svg");
    }
  });

  it("serializes path attributes correctly", () => {
    expect(iconMarkup("trophy")).toContain('d="M4 22h16"');
  });
});

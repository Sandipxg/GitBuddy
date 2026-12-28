import { describe, expect, it } from "vitest";
import { patchSvg } from "./patch";

const base = { id: "pull-requests", icon: "git-pull-request", size: 48, uid: "t" } as const;

describe("patchSvg", () => {
  it("gets richer with each tier", () => {
    const [bronze, silver, gold, legendary] = ([1, 2, 3, 4] as const).map((tier) => patchSvg({ ...base, tier }));
    expect(bronze).not.toContain("linearGradient");
    expect(silver).toContain('id="t-m"');
    expect(gold).toContain('id="t-th"');
    expect(gold.match(/<polygon/g)?.length).toBe(2); // two embroidered stars
    expect(legendary).toContain("bp-spin");
    expect(legendary).toContain("LEGEND");
    // Static art: no per-badge animation or SVG filters (they made the board lag).
    expect(legendary).not.toContain("<style>");
    expect(legendary).not.toContain("<filter");
  });

  it("drops invisible details at small sizes", () => {
    const small = patchSvg({ ...base, tier: 4, size: 24 });
    const big = patchSvg({ ...base, tier: 4, size: 48 });
    expect(small.length).toBeLessThan(big.length);
    expect(small).not.toContain("LEGEND");
  });

  it("draws a stitched outline when locked", () => {
    const svg = patchSvg({ ...base, tier: 3, locked: true });
    expect(svg).toContain("stroke-dasharray");
    expect(svg).not.toContain("<defs>");
    expect(svg).toContain("bp-t0");
  });

  it("keeps ids unique per instance and escapes the title", () => {
    const svg = patchSvg({ ...base, tier: 2, uid: ":r1:", title: 'A <"b">' });
    expect(svg).toContain('id="r1-m"');
    expect(svg).toContain('aria-label="A &lt;&quot;b&quot;&gt;"');
    expect(svg).toContain("<title>A &lt;&quot;b&quot;&gt;</title>");
  });

  it("can be placed inside another SVG", () => {
    expect(patchSvg({ ...base, tier: 1, x: 10, y: 20 })).toContain(' x="10" y="20"');
  });
});

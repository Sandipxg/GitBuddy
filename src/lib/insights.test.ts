import { achievements, languageOverlap, radarAxes } from "./insights";
import { repo, user } from "../test/fixtures";

const now = Date.parse("2024-06-30T00:00:00Z");

describe("achievements", () => {
  it("awards badges from public data", () => {
    const profile = {
      user: user({ followers: 2_000, created_at: "2010-01-01T00:00:00Z", hireable: true }),
      repos: [
        repo({ name: "big", stargazers_count: 1_500, description: "x", pushed_at: "2024-06-01T00:00:00Z" }),
        ...["Go", "Rust", "C", "Python", "Ruby", "Java", "PHP", "Lua"].map((language) => repo({ language, description: "x" })),
      ],
      reposTruncated: false,
    };
    const ids = achievements(profile, now).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["star-magnet", "community", "polyglot", "veteran", "active", "documenter", "hireable"]));
    expect(ids).not.toContain("mega-star");
  });

  it("returns nothing for an empty new account", () => {
    expect(achievements({ user: user({ created_at: "2024-06-01T00:00:00Z" }), repos: [], reposTruncated: false }, now)).toEqual([]);
  });
});

describe("comparison insights", () => {
  const a = { user: user({ followers: 100 }), repos: [repo({ language: "Go", stargazers_count: 99 }), repo({ language: "Rust" })], reposTruncated: false };
  const b = { user: user({ followers: 10 }), repos: [repo({ language: "Go", stargazers_count: 9 }), repo({ language: "Python" })], reposTruncated: false };

  it("computes language overlap", () => {
    const o = languageOverlap(a, b);
    expect(o.shared.map((s) => s.name)).toEqual(["Go"]);
    expect(o.onlyFirst).toEqual(["Rust"]);
    expect(o.onlySecond).toEqual(["Python"]);
    expect(o.similarity).toBeCloseTo(33.33, 1);
  });

  it("normalises radar axes so the leader is 100", () => {
    const axes = radarAxes(a, b, now);
    const pop = axes.find((x) => x.axis === "Popularity")!;
    expect(pop.first).toBe(100);
    expect(pop.second).toBe(50);
    expect(axes).toHaveLength(6);
    for (const ax of axes) {
      expect(ax.first).toBeGreaterThanOrEqual(0);
      expect(ax.second).toBeLessThanOrEqual(100);
    }
  });
});

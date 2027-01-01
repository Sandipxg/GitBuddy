import { DEFAULT_CARD_PREFS, parseCardPrefs } from "./cardPrefs";
import { renderCard } from "./card";
import { rankEntries } from "./scoring";

describe("parseCardPrefs", () => {
  it("keeps valid choices and drops the rest", () => {
    expect(parseCardPrefs(null)).toEqual(DEFAULT_CARD_PREFS);
    expect(parseCardPrefs({ color: "pink", theme: "light", badges: ["streak", "nope", "streak", "rank"], stats: false })).toEqual({
      color: "pink",
      theme: "light",
      badges: ["streak", "rank"],
      stats: false,
    });
    expect(parseCardPrefs({ color: "rainbow", theme: "x", badges: "all", stats: "yes" })).toEqual(DEFAULT_CARD_PREFS);
    expect(parseCardPrefs({ theme: "transparent" }).theme).toBe("transparent");
    expect(parseCardPrefs({ theme: "high-contrast" }).theme).toBe("high-contrast");
    expect(parseCardPrefs({ badges: Array(20).fill(0).map((_, i) => ["rank", "streak", "commits", "reviews", "repos", "regular", "pull-requests", "contributions", "on-fire", "founder", "rank"][i % 11]) }).badges).toHaveLength(10);
  });
});

describe("renderCard with prefs", () => {
  const [entry] = rankEntries([
    { login: "octo", displayLogin: "Octo", name: "Octo", avatarUrl: "", checks: 1, firstCheckedAt: "2026-12-18T00:00:00.000Z", lastCheckedAt: "2026-12-18T00:00:00.000Z", activeWeeks: 40, currentStreak: 8, longestStreak: 31, contributions: 900, commits: 700, prs: 60, reviews: 10, repos: 11 },
  ]);
  const card = (prefs: Parameters<typeof parseCardPrefs>[0]) => renderCard({ entry, total: 5 }, { login: "octo", avatar: null, prefs: parseCardPrefs(prefs) });

  it("uses the chosen colour and theme", () => {
    expect(card({ color: "blue" })).toContain('stop-color="#5ad1ff"');
    expect(card({ theme: "light" })).toContain("#ffffff");
  });

  it("shows only the chosen badges, in order, and can hide them all", () => {
    const svg = card({ badges: ["streak", "rank"] });
    expect(svg).toContain("BADGES · 2");
    expect(svg.indexOf("30-day streak")).toBeLessThan(svg.indexOf("Number 1"));
    expect(card({ badges: [] })).not.toContain("BADGES");
  });

  it("can hide the stat tiles", () => {
    expect(card({ stats: true })).toContain(">Commits<");
    expect(card({ stats: false })).not.toContain(">Commits<");
  });
});

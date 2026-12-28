import { describe, expect, it } from "vitest";
import { esc, renderCard } from "./card";
import { LEAGUE_TEXT_COLORS, rankEntries } from "./scoring";

const [entry] = rankEntries([
  {
    login: "octo",
    displayLogin: "Octo",
    name: 'Octo <"Cat">',
    avatarUrl: "https://avatars.githubusercontent.com/u/1",
    checks: 1,
    firstCheckedAt: "2026-12-18T00:00:00.000Z",
    lastCheckedAt: "2026-12-18T00:00:00.000Z",
    activeWeeks: 40,
    currentStreak: 8,
    longestStreak: 31,
    contributions: 900,
    commits: 700,
    prs: 60,
    reviews: 10,
    repos: 11,
  },
]);

describe("renderCard", () => {
  it("shows rank, Pulse, league and badges, with text escaped", () => {
    const svg = renderCard({ entry, total: 42 }, { login: "octo", avatar: "data:image/png;base64,AAAA" });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("#1");
    expect(svg).toContain("of 42 on GitBuddy");
    expect(svg).toContain(entry.score.toFixed(1));
    expect(svg).toContain("Number 1");
    expect(svg).toContain("30-day streak");
    expect(svg).toContain(entry.title);
    expect(svg).toContain("Octo &lt;&quot;Cat&quot;&gt;");
    expect(svg).not.toContain('<"Cat">');
    expect(svg).toContain('href="data:image/png;base64,AAAA"');
  });

  it("falls back to an initial without an avatar, and has a light theme", () => {
    const svg = renderCard({ entry, total: 1 }, { login: "octo", avatar: null, theme: "light" });
    expect(svg).not.toContain("<image");
    expect(svg).toContain("#ffffff");
    expect(svg).toContain(`fill="${LEAGUE_TEXT_COLORS.light[entry.league]}"`);
  });

  it("uses dark league text colour on dark cards", () => {
    const svg = renderCard({ entry, total: 1 }, { login: "octo", avatar: null, theme: "dark" });
    expect(svg).toContain(`fill="${LEAGUE_TEXT_COLORS.dark[entry.league]}"`);
  });

  it("renders a not-ranked card", () => {
    const svg = renderCard(null, { login: "ghost", avatar: null });
    expect(svg).toContain("@ghost isn't on the board yet");
  });

  it("escapes XML", () => {
    expect(esc(`<a href="x">&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;");
  });
});

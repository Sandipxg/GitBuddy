import { linkedInComposeUrl, wrapShareTexts } from "./wrapShare";
import type { Wrap } from "./wrap";

const w = {
  year: 2026,
  login: "octocat",
  partial: false,
  total: 1184,
  activeDays: 252,
  longestStreak: 16,
  busiestMonth: 9,
  languages: [{ name: "TypeScript", color: "#3178c6", commits: 10, share: 0.6 }],
  prs: 64,
  mergedPrs: 51,
  prsSampled: 60,
  archetype: { id: "explorer", title: "The Open Source Explorer", line: "" },
} as unknown as Wrap;
const URL = "https://gitbuddy-project.vercel.app/wrap/octocat";

describe("wrapShareTexts", () => {
  it("writes a full post with highlights, an invitation and the link", () => {
    const { long } = wrapShareTexts(w, URL, true);
    expect(long.startsWith("My 2026 on GitHub, wrapped 🎁")).toBe(true);
    for (const t of ["1,184 contributions across 252 active days", "16 days in a row", "Busiest month: October", "Mostly TypeScript", "64 pull requests, 85% merged", "The Open Source Explorer", 'Watch my whole year as a story, then tap "Get your Wrap" to see yours 👇', URL, "#GitHubWrap"]) {
      expect(long).toContain(t);
    }
  });

  it("keeps the invitation short, without sign-in instructions", () => {
    expect(wrapShareTexts(w, URL, true).long).not.toMatch(/sign in/i);
  });

  it("keeps the X post within the limit and speaks for others when it isn't your wrap", () => {
    const { short } = wrapShareTexts({ ...w, archetype: { ...w.archetype, title: "x".repeat(300) } } as Wrap, URL, false);
    expect(short.length + 24).toBeLessThanOrEqual(280);
    expect(short).toContain("@octocat's 2026 on GitHub");
    expect(wrapShareTexts(w, URL, true).short).toContain("get your own GitHub Wrap");
    expect(wrapShareTexts(w, URL, false).long).toContain("Watch the whole year as a story");
    expect(wrapShareTexts({ ...w, partial: true } as Wrap, URL, true).long).toContain("2026 so far");
  });
});

describe("linkedInComposeUrl", () => {
  it("opens LinkedIn's composer with the whole post, emoji and link included", () => {
    const text = "My 2026 on GitHub 🎁\nhttps://example.com/wrap/octocat";
    expect(linkedInComposeUrl(text)).toBe(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`);
  });
});

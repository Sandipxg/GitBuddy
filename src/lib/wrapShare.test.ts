import { linkedInHref, wrapShareTexts } from "./wrapShare";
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
  mergedPrs: 51,
  archetype: { id: "explorer", title: "The Open Source Explorer", line: "" },
} as unknown as Wrap;
const URL = "https://gitbuddy-project.vercel.app/wrap/octocat";

describe("wrapShareTexts", () => {
  it("writes a full post with highlights, an invitation and the link", () => {
    const { long } = wrapShareTexts(w, URL, true);
    expect(long.startsWith("My 2026 on GitHub, wrapped 🎁")).toBe(true);
    for (const t of ["1,184 contributions across 252 active days", "16 days in a row", "Busiest month: October", "Mostly TypeScript", "51 pull requests merged", "The Open Source Explorer", "Curious what your year looks like? Get your own GitHub Wrap 👇", URL, "#GitHubWrap"]) {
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
    expect(wrapShareTexts(w, URL, true).short).toContain("Get your own GitHub Wrap");
    expect(wrapShareTexts({ ...w, partial: true } as Wrap, URL, true).long).toContain("2026 so far");
  });
});

describe("linkedInHref", () => {
  const text = "My 2026 on GitHub 🎁\nhttps://example.com/wrap/octocat";
  it("hands the post to the LinkedIn app on Android, with the web composer as fallback", () => {
    const { href, newTab } = linkedInHref(text, "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131 Mobile");
    expect(href.startsWith("intent:#Intent;action=android.intent.action.SEND;type=text/plain;package=com.linkedin.android;")).toBe(true);
    expect(href).toContain(`S.android.intent.extra.TEXT=${encodeURIComponent(text)}`);
    expect(href).toContain("S.browser_fallback_url=" + encodeURIComponent("https://www.linkedin.com/feed/?shareActive=true&text="));
    expect(href.endsWith(";end")).toBe(true);
    expect(newTab).toBe(false);
  });
  it("uses the composer link on iPhone (same tab, so iOS can open the app) and on computers (new tab)", () => {
    const ios = linkedInHref(text, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    expect(ios.href).toBe(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`);
    expect(ios.newTab).toBe(false);
    expect(linkedInHref(text, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131").newTab).toBe(true);
  });
});

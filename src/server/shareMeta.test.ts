import { readFileSync } from "node:fs";
import { injectShareMeta, PREVIEW_BOT_RE, shareMeta } from "./shareMeta";

describe("shareMeta", () => {
  it("names the shared profile, comparison, contributions or repo", () => {
    expect(shareMeta("/analyze/octocat")).toMatchObject({ title: "@octocat on GitBuddy: developer score and profile analysis", image: "https://github.com/octocat.png?size=400", url: "https://gitbuddy-project.vercel.app/analyze/octocat" });
    expect(shareMeta("/compare/a/b")?.title).toBe("@a vs @b on GitBuddy");
    expect(shareMeta("/contributions/octocat/")?.title).toContain("@octocat");
    expect(shareMeta("/repo/facebook/react")?.title).toBe("Is facebook/react a good first contribution? · Repo Buddy");
  });

  it("previews a shared rank card with the card itself as a large image", () => {
    const m = shareMeta("/card/Sandipxg");
    expect(m).toMatchObject({ title: "@Sandipxg's GitBuddy card", image: "https://gitbuddy-project.vercel.app/api/card?user=Sandipxg&format=png", large: true });
    const html = injectShareMeta(readFileSync("index.html", "utf8"), m!);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image"');
    expect(html).toContain('<meta property="og:image" content="https://gitbuddy-project.vercel.app/api/card?user=Sandipxg&amp;format=png"');
  });

  it("previews a shared GitHub Wrap with its own wide image and year", () => {
    const m = shareMeta("/wrap/Sandipxg", "?year=2025");
    expect(m).toMatchObject({
      title: "@Sandipxg's 2025 GitHub Wrap",
      image: "https://gitbuddy-project.vercel.app/api/wrap?user=Sandipxg&year=2025",
      url: "https://gitbuddy-project.vercel.app/wrap/Sandipxg?year=2025",
      large: true,
    });
    expect(shareMeta("/wrap/Sandipxg")?.image).toMatch(/\/api\/wrap\?user=Sandipxg&year=\d{4}$/);
    expect(shareMeta("/wrap")).toBeNull();
    expect(shareMeta("/wrap/bad name")).toBeNull();
  });

  it("ignores other pages and invalid names", () => {
    expect(shareMeta("/")).toBeNull();
    expect(shareMeta("/leaderboard")).toBeNull();
    expect(shareMeta("/analyze/bad name")).toBeNull();
    expect(shareMeta("/analyze/-bad")).toBeNull();
  });

  it("rewrites the real index.html tags and escapes text", () => {
    const html = readFileSync("index.html", "utf8");
    const out = injectShareMeta(html, { title: 'A "<b>"', description: "d & e", image: "https://x/i.png", url: "https://x/u" });
    expect(out).toContain("<title>A &quot;&lt;b&gt;&quot;</title>");
    expect(out).toContain('<meta property="og:title" content="A &quot;&lt;b&gt;&quot;"');
    expect(out).toContain('<meta property="og:description" content="d &amp; e"');
    expect(out).toContain('<meta property="og:image" content="https://x/i.png"');
    expect(out).toContain('<meta name="twitter:title" content="A &quot;&lt;b&gt;&quot;"');
    expect(out).toContain('<meta property="og:url" content="https://x/u"');
    expect(out).not.toContain("GitBuddy: profiles, Repo Buddy and open-source programs");
  });

  it("knows the common preview bots", () => {
    for (const ua of ["LinkedInBot/1.0 (compatible; Mozilla/5.0)", "WhatsApp/2.23", "Twitterbot/1.0", "facebookexternalhit/1.1", "Slackbot-LinkExpanding 1.0", "Discordbot/2.0"]) expect(PREVIEW_BOT_RE.test(ua)).toBe(true);
    expect(PREVIEW_BOT_RE.test("Mozilla/5.0 (Windows NT 10.0) Chrome/130")).toBe(false);
  });
});

import { NAV } from "../components/navItems";
import { buildPaletteItems, type PaletteRecents } from "./palette";

const recents: PaletteRecents = {
  profiles: [{ login: "repo-user", avatarUrl: "", name: null, viewedAt: 1 }],
  comparisons: [{ first: "repo-one", second: "repo-two", viewedAt: 1 }],
  repos: [{ fullName: "owner/repo", avatarUrl: "", viewedAt: 1 }],
};

describe("buildPaletteItems", () => {
  it("shows all tools followed by recent searches for an empty query", () => {
    const items = buildPaletteItems("", recents, NAV);
    const toolCount = NAV.reduce((count, group) => count + group.items.length, 0);

    expect(items.slice(0, toolCount).every((item) => item.kind === "tool")).toBe(true);
    expect(items.slice(toolCount).map((item) => item.label)).toEqual([
      "repo-user",
      "repo-one vs repo-two",
      "owner/repo",
    ]);
  });

  it("filters tool and recent results by a case-insensitive substring", () => {
    const items = buildPaletteItems("PROFILE", {
      ...recents,
      profiles: [{ login: "profile-fan", avatarUrl: "", name: null, viewedAt: 1 }],
      comparisons: [],
      repos: [],
    }, NAV);

    expect(items.filter((item) => item.kind === "tool").map((item) => item.label)).toEqual(["My Profile", "Analyze profile", "Compare profiles"]);
    expect(items.filter((item) => item.kind === "recent").map((item) => item.label)).toEqual(["profile-fan"]);
  });

  it("adds a Go to item for usernames and repositories", () => {
    const usernameItems = buildPaletteItems("torvalds", recents, NAV);
    const repoItems = buildPaletteItems("vercel/next.js", recents, NAV);

    expect(usernameItems[0]).toMatchObject({
      kind: "goto",
      to: { name: "analyze", username: "torvalds" },
    });
    expect(repoItems[0]).toMatchObject({
      kind: "goto",
      to: { name: "repo", owner: "vercel", repo: "next.js" },
    });
  });

  it("orders Go to before matching tools and recents", () => {
    const items = buildPaletteItems("repo", recents, NAV);

    expect(items.map((item) => item.kind)).toEqual([
      "goto",
      "tool",
      "tool",
      "recent",
      "recent",
      "recent",
    ]);
    expect(items.map((item) => item.label)).toEqual([
      "Go to repo",
      "Repo Buddy",
      "Compare repos",
      "repo-user",
      "repo-one vs repo-two",
      "owner/repo",
    ]);
  });
});

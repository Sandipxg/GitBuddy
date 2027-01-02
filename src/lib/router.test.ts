import { safeNextPath, buildPath, parseRoute } from "./router";

describe("router", () => {
  it.each([
    ["/", "", { name: "landing" }],
    ["/app", "", { name: "home" }],
    ["/signin", "", { name: "signin" }],
    ["/app/x", "", { name: "not_found" }],
    ["/analyze", "", { name: "analyze", username: null }],
    ["/analyze/torvalds", "", { name: "analyze", username: "torvalds" }],
    ["/analyze/bad%20name", "", { name: "analyze", username: null }],
    ["/compare", "", { name: "compare", first: null, second: null }],
    ["/compare/a/b", "", { name: "compare", first: "a", second: "b" }],
    ["/", "?user=octocat", { name: "analyze", username: "octocat" }],
    ["/", "?compare=a,b", { name: "compare", first: "a", second: "b" }],
    ["/repo", "", { name: "repo", owner: null, repo: null }],
    ["/repo/vercel/next.js", "", { name: "repo", owner: "vercel", repo: "next.js" }],
    ["/repo/bad%20owner/x", "", { name: "repo", owner: null, repo: null }],
    ["/programs", "", { name: "programs", id: null, org: null }],
    ["/programs/gssoc", "", { name: "programs", id: "gssoc", org: null }],
    ["/programs/org/kubernetes", "", { name: "programs", id: null, org: "kubernetes" }],
    ["/programs/org/bad%20org", "", { name: "programs", id: null, org: null }],
    ["/contributions", "", { name: "contributions", username: null }],
    ["/contributions/octocat", "", { name: "contributions", username: "octocat" }],
    ["/contributions/a/b", "", { name: "not_found" }],
    ["/team", "", { name: "not_found" }],
    ["/docs", "", { name: "docs" }],
    ["/me", "", { name: "me" }],
    ["/card/Octocat", "", { name: "card", username: "Octocat" }],
    ["/card", "", { name: "not_found" }],
    ["/docs/x", "", { name: "not_found" }],
    ["/repo-compare", "", { name: "repoCompare", first: null, second: null }],
    ["/repo-compare/a/b", "", { name: "repoCompare", first: "a/b", second: null }],
    ["/repo-compare/vercel/next.js/remix-run/remix", "", { name: "repoCompare", first: "vercel/next.js", second: "remix-run/remix" }],
    ["/repo-compare/a/b/c/d/e", "", { name: "not_found" }],
    ["/nope", "", { name: "not_found" }],
    ["/analyze/a/b", "", { name: "not_found" }],
  ])("parses %s%s", (path, search, expected) => {
    expect(parseRoute(path, search)).toEqual(expected);
  });

  it("builds paths that round-trip", () => {
    const routes = [
      { name: "home" as const },
      { name: "landing" as const },
      { name: "analyze" as const, username: "torvalds" },
      { name: "compare" as const, first: "a", second: "b" },
      { name: "repo" as const, owner: "facebook", repo: "react" },
      { name: "repo" as const, owner: null, repo: null },
      { name: "programs" as const, id: "cncf", org: null },
      { name: "repoCompare" as const, first: "a/b", second: "c/d" },
      { name: "repoCompare" as const, first: "a/b", second: null },
      { name: "programs" as const, id: null, org: "apache" },
      { name: "contributions" as const, username: "octocat" },
      { name: "contributions" as const, username: null },
    ];
    for (const r of routes) expect(parseRoute(buildPath(r))).toEqual(r);
    expect(buildPath({ name: "compare", first: "a", second: null })).toBe("/compare");
  });
});

describe("safeNextPath", () => {
  it("keeps in-app paths", () => {
    expect(safeNextPath("/analyze/torvalds")).toBe("/analyze/torvalds");
    expect(safeNextPath("/programs/gssoc?x=1")).toBe("/programs/gssoc?x=1");
  });

  it("falls back to /app for anything that could leave the app", () => {
    for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/signin", "/"]) {
      expect(safeNextPath(bad)).toBe("/app");
    }
  });
});

describe("leaderboard route", () => {
  it("parses and builds /leaderboard", () => {
    expect(parseRoute("/leaderboard")).toEqual({ name: "leaderboard" });
    expect(buildPath({ name: "leaderboard" })).toBe("/leaderboard");
    expect(parseRoute("/leaderboard/extra")).toEqual({ name: "not_found" });
  });

  it("keeps a known league in the URL and ignores any other value", () => {
    expect(parseRoute("/leaderboard", "?league=Comet")).toEqual({ name: "leaderboard", league: "comet" });
    expect(parseRoute("/leaderboard", "?league=gold")).toEqual({ name: "leaderboard" });
    expect(buildPath({ name: "leaderboard", league: "comet" })).toBe("/leaderboard?league=comet");
  });
});

describe("analyze tab route", () => {
  it("parses valid tabs and ignores unknown values", () => {
    expect(parseRoute("/analyze/torvalds", "?tab=repos")).toEqual({ name: "analyze", username: "torvalds", tab: "repos" });
    expect(parseRoute("/analyze/torvalds", "?tab=Activity")).toEqual({ name: "analyze", username: "torvalds", tab: "activity" });
    expect(parseRoute("/analyze/torvalds", "?tab=overview")).toEqual({ name: "analyze", username: "torvalds", tab: "overview" });
    expect(parseRoute("/analyze/torvalds", "?tab=unknown")).toEqual({ name: "analyze", username: "torvalds" });
  });

  it("builds paths omitting default overview tab", () => {
    expect(buildPath({ name: "analyze", username: "torvalds" })).toBe("/analyze/torvalds");
    expect(buildPath({ name: "analyze", username: "torvalds", tab: "overview" })).toBe("/analyze/torvalds");
    expect(buildPath({ name: "analyze", username: "torvalds", tab: "repos" })).toBe("/analyze/torvalds?tab=repos");
    expect(buildPath({ name: "analyze", username: "torvalds", tab: "activity" })).toBe("/analyze/torvalds?tab=activity");
    expect(buildPath({ name: "analyze", username: null, tab: "repos" })).toBe("/analyze");
  });
});

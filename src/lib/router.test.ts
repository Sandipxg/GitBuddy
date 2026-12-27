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

describe("shared leaderboard route", () => {
  it("round-trips a valid username without adding other parameters", () => {
    const route = { name: "leaderboard" as const, user: "Octocat" };
    expect(buildPath(route)).toBe("/leaderboard?user=Octocat");
    expect(parseRoute("/leaderboard", "?user=Octocat&extra=1")).toEqual(route);
  });

  it("round-trips a shared username together with a league filter", () => {
    const route = { name: "leaderboard" as const, league: "comet" as const, user: "Octocat" };
    expect(buildPath(route)).toBe("/leaderboard?league=comet&user=Octocat");
    expect(parseRoute("/leaderboard", "?user=Octocat&league=Comet")).toEqual(route);
    expect(parseRoute("/leaderboard", "?user=bad%20name&league=comet")).toEqual({ name: "leaderboard", league: "comet" });
  });

  it("ignores invalid or absent shared usernames", () => {
    expect(parseRoute("/leaderboard", "?user=bad%20name")).toEqual({ name: "leaderboard" });
    expect(parseRoute("/leaderboard", "?user=")).toEqual({ name: "leaderboard" });
  });
});

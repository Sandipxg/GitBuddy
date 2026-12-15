import { buildPath, parseRoute } from "./router";

describe("router", () => {
  it.each([
    ["/", "", { name: "home" }],
    ["/analyze", "", { name: "analyze", username: null }],
    ["/analyze/torvalds", "", { name: "analyze", username: "torvalds" }],
    ["/analyze/bad%20name", "", { name: "analyze", username: null }],
    ["/compare", "", { name: "compare", first: null, second: null }],
    ["/compare/a/b", "", { name: "compare", first: "a", second: "b" }],
    ["/", "?user=octocat", { name: "analyze", username: "octocat" }],
    ["/", "?compare=a,b", { name: "compare", first: "a", second: "b" }],
    ["/nope", "", { name: "not_found" }],
    ["/analyze/a/b", "", { name: "not_found" }],
  ])("parses %s%s", (path, search, expected) => {
    expect(parseRoute(path, search)).toEqual(expected);
  });

  it("builds paths that round-trip", () => {
    const routes = [
      { name: "home" as const },
      { name: "analyze" as const, username: "torvalds" },
      { name: "compare" as const, first: "a", second: "b" },
    ];
    for (const r of routes) expect(parseRoute(buildPath(r))).toEqual(r);
    expect(buildPath({ name: "compare", first: "a", second: null })).toBe("/compare");
  });
});

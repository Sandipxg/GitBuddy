import { sharedTarget } from "./shareTarget";

describe("sharedTarget", () => {
  it("describes shared profile, compare, contributions and repo links", () => {
    expect(sharedTarget("/analyze/octocat")).toEqual({ label: "@octocat's profile analysis", accounts: ["octocat"] });
    expect(sharedTarget("/compare/a/b")).toEqual({ label: "@a vs @b", accounts: ["a", "b"] });
    expect(sharedTarget("/contributions/octocat")?.label).toBe("@octocat's open-source contributions");
    expect(sharedTarget("/repo/facebook/react")).toEqual({ label: "the Repo Buddy report for facebook/react", accounts: ["facebook"] });
    expect(sharedTarget("/repo-compare/a/b/c/d")?.accounts).toEqual(["a", "c"]);
    expect(sharedTarget("/card/octocat")).toEqual({ label: "@octocat's GitBuddy card", accounts: ["octocat"] });
  });

  it("ignores links that aren't about someone", () => {
    expect(sharedTarget("/app")).toBeNull();
    expect(sharedTarget("/analyze")).toBeNull();
    expect(sharedTarget("/programs/gssoc")).toBeNull();
  });
});

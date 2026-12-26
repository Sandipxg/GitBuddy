import { isCacheableGithubApiRequest } from "./pwaCache";

describe("PWA GitHub API cache safety", () => {
  it("caches public GitHub API requests", () => {
    const request = new Request("https://api.github.com/users/octocat");
    expect(isCacheableGithubApiRequest({ url: new URL(request.url), request })).toBe(true);
  });

  it("does not cache authenticated GitHub API requests", () => {
    const request = new Request("https://api.github.com/user", {
      headers: { Authorization: "Bearer gho_test" },
    });
    expect(isCacheableGithubApiRequest({ url: new URL(request.url), request })).toBe(false);
  });

  it("does not cache other origins", () => {
    const request = new Request("https://example.com/api/users/octocat");
    expect(isCacheableGithubApiRequest({ url: new URL(request.url), request })).toBe(false);
  });
});

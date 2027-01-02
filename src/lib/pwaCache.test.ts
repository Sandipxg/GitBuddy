import { isCacheableGithubApiRequest, isSameOriginApiRequest } from "./pwaCache";

describe("PWA runtime caching rules", () => {
  it("matches same-origin /api endpoints for NetworkOnly", () => {
    expect(isSameOriginApiRequest({ url: new URL("https://gitbuddy-project.vercel.app/api/auth/get-session"), sameOrigin: true })).toBe(true);
    expect(isSameOriginApiRequest({ url: new URL("https://gitbuddy-project.vercel.app/api"), sameOrigin: true })).toBe(true);
    expect(isSameOriginApiRequest({ url: new URL("https://api.github.com/repos/x/api/commits"), sameOrigin: false })).toBe(false);
    expect(isSameOriginApiRequest({ url: new URL("https://gitbuddy-project.vercel.app/analyze/octocat"), sameOrigin: true })).toBe(false);
  });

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

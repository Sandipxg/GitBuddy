import { missingConfig, normalizeUrl } from "../../api/auth";

describe("api/auth", () => {
  it("restores the path that vercel.json moved into __path", () => {
    expect(normalizeUrl("https://x.dev/api/auth?__path=callback/github&code=1&state=2")).toBe(
      "https://x.dev/api/auth/callback/github?code=1&state=2",
    );
    expect(normalizeUrl("https://x.dev/api/auth/?__path=get-session")).toBe("https://x.dev/api/auth/get-session");
  });

  it("leaves URLs that already carry the path alone", () => {
    expect(normalizeUrl("https://x.dev/api/auth/get-session")).toBe("https://x.dev/api/auth/get-session");
    expect(normalizeUrl("https://x.dev/api/auth/callback/github?__path=callback/github&code=1")).toBe(
      "https://x.dev/api/auth/callback/github?code=1",
    );
  });

  it("reports missing configuration by name", () => {
    const saved = { ...process.env };
    delete process.env.GITHUB_CLIENT_ID;
    process.env.GITHUB_CLIENT_SECRET = "s";
    delete process.env.BETTER_AUTH_SECRET;
    expect(missingConfig()).toEqual(["GITHUB_CLIENT_ID", "BETTER_AUTH_SECRET"]);
    process.env = saved;
  });
});

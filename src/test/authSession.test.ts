// @vitest-environment node
/**
 * Regression test: the GitHub login must survive sign-in into the session.
 * With `input: false` on the field, Better Auth 1.7 dropped it, every session
 * had no login, and the leaderboard treated signed-in users as signed out.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const U = "https://gitbuddy.test";
const KEYS = ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

beforeAll(() => {
  Object.assign(process.env, {
    GITHUB_CLIENT_ID: "cid",
    GITHUB_CLIENT_SECRET: "csecret",
    BETTER_AUTH_SECRET: "test-secret-that-is-long-enough-for-better-auth-0123456789",
    BETTER_AUTH_URL: U,
  });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("github.com/login/oauth/access_token")) return Response.json({ access_token: "gho_x", token_type: "bearer", scope: "read:user" });
    if (url.endsWith("api.github.com/user")) return Response.json({ id: 7, login: "Octo-Cat", name: "Octo", email: "o@example.com", avatar_url: "https://a/7" });
    if (url.includes("api.github.com/user/emails")) return Response.json([{ email: "o@example.com", primary: true, verified: true }]);
    throw new Error(`unexpected fetch ${url}`);
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("GitHub sign-in", () => {
  it("keeps the GitHub login in the session, blocks edits and asks GitHub to pick an account", async () => {
    vi.resetModules();
    const auth = await import("../../api/auth");
    const jar = new Map<string, string>();
    const keep = (res: Response) => {
      for (const c of res.headers.getSetCookie()) {
        const [kv] = c.split(";");
        const i = kv.indexOf("=");
        if (kv.slice(i + 1)) jar.set(kv.slice(0, i), kv.slice(i + 1));
        else jar.delete(kv.slice(0, i));
      }
    };
    const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

    let res = await auth.handle(
      new Request(`${U}/api/auth/sign-in/social`, {
        method: "POST",
        headers: { origin: U, "content-type": "application/json" },
        body: JSON.stringify({ provider: "github", callbackURL: "/leaderboard" }),
      }),
    );
    keep(res);
    const authorize = new URL(((await res.json()) as { url: string }).url);
    expect(authorize.searchParams.get("prompt")).toBe("select_account");

    res = await auth.handle(new Request(`${U}/api/auth/callback/github?code=c&state=${authorize.searchParams.get("state")}`, { headers: { cookie: cookie() } }));
    keep(res);
    expect(res.headers.get("location")).toBe("/leaderboard");

    res = await auth.handle(new Request(`${U}/api/auth/get-session`, { headers: { cookie: cookie() } }));
    expect(((await res.json()) as { user: { login?: string } }).user.login).toBe("Octo-Cat");
    expect(await auth.sessionLogin(new Request(`${U}/api/leaderboard`, { headers: { cookie: cookie() } }))).toBe("Octo-Cat");

    res = await auth.handle(
      new Request(`${U}/api/auth/update-user`, {
        method: "POST",
        headers: { cookie: cookie(), origin: U, "content-type": "application/json" },
        body: JSON.stringify({ login: "torvalds" }),
      }),
    );
    expect(res.status).toBe(404);
  }, 15_000);
});

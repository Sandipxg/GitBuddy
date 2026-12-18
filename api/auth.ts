/// <reference types="node" />
/**
 * Sign in with GitHub (Better Auth), as one Vercel function.
 *
 * Runs without a database: OAuth state, the session and the GitHub account
 * (including its access token) live in encrypted, http-only cookies. The SPA
 * reads the session from /api/auth/get-session and the GitHub token from
 * /api/auth/get-access-token, then calls the GitHub API with it.
 *
 * vercel.json rewrites /api/auth/* here as /api/auth?__path=*; normalizeUrl
 * restores the original path so Better Auth's router sees /api/auth/<route>.
 *
 * Required environment variables: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET,
 * BETTER_AUTH_SECRET. Optional: BETTER_AUTH_URL (defaults to the Vercel
 * production URL).
 */
import { betterAuth } from "better-auth";

const env = process.env;
const BASE_PATH = "/api/auth";
const WEEK = 60 * 60 * 24 * 7;

function baseURL(): string | undefined {
  if (env.BETTER_AUTH_URL) return env.BETTER_AUTH_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return undefined;
}

/** Which required variables are missing (names only). */
export function missingConfig(): string[] {
  return ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "BETTER_AUTH_SECRET"].filter((k) => !env[k]);
}

function createAuth() {
  return betterAuth({
    appName: "GitBuddy",
    baseURL: baseURL(),
    basePath: BASE_PATH,
    secret: env.BETTER_AUTH_SECRET,
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID!,
        clientSecret: env.GITHUB_CLIENT_SECRET!,
        // Better Auth's default scopes (read:user, user:email): public profile and
        // email only. The app never asks for repository access.
        mapProfileToUser: (profile) => ({ login: profile.login }),
        // After signing out, GitHub asks which account to use instead of
        // silently signing the same account back in.
        prompt: "select_account",
      },
    },
    user: {
      additionalFields: {
        // Not `input: false`: Better Auth 1.7 then drops the value mapped from
        // the GitHub profile, and sessions end up without a login. Users can't
        // edit it either way: /update-user is disabled below.
        login: { type: "string", required: false },
      },
    },
    // Nothing in the app edits the user; keep `login` exactly as GitHub reported it.
    disabledPaths: ["/update-user"],
    session: {
      expiresIn: WEEK,
      cookieCache: { enabled: true, maxAge: WEEK, strategy: "jwe", refreshCache: true },
    },
    account: {
      storeStateStrategy: "cookie",
      storeAccountCookie: true,
    },
    // Show OAuth errors (cancelled consent, expired state…) on the app's sign-in page.
    onAPIError: { errorURL: "/signin" },
  });
}

let instance: ReturnType<typeof createAuth> | null = null;
const getAuth = () => (instance ??= createAuth());

/**
 * The GitHub login of the signed-in user, read from the session cookie
 * (cookie cache, no database). Null when signed out or sign-in isn't configured.
 */
export async function sessionLogin(request: Request): Promise<string | null> {
  if (missingConfig().length > 0) return null;
  try {
    const session = await getAuth().api.getSession({ headers: request.headers });
    const login = (session?.user as { login?: unknown } | undefined)?.login;
    return typeof login === "string" && login ? login : null;
  } catch {
    return null;
  }
}

/** Undo the vercel.json rewrite: /api/auth?__path=a/b → /api/auth/a/b. */
export function normalizeUrl(raw: string): string {
  const url = new URL(raw);
  const path = url.searchParams.get("__path");
  if (path === null) return raw;
  url.searchParams.delete("__path");
  if (url.pathname === BASE_PATH || url.pathname === `${BASE_PATH}/`) url.pathname = `${BASE_PATH}/${path}`;
  return url.toString();
}

export async function handle(request: Request): Promise<Response> {
  const missing = missingConfig();
  if (missing.length > 0) {
    return Response.json(
      { code: "AUTH_NOT_CONFIGURED", message: `Sign-in is not configured on this deployment. Missing: ${missing.join(", ")}.` },
      { status: 503 },
    );
  }
  const url = normalizeUrl(request.url);
  const req =
    url === request.url
      ? request
      : new Request(url, {
          method: request.method,
          headers: request.headers,
          body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
          duplex: "half",
        } as RequestInit);
  return getAuth().handler(req);
}

export const GET = handle;
export const POST = handle;

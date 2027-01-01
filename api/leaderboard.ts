/// <reference types="node" />
/**
 * Live leaderboard API, one Vercel function (D-017, D-018).
 *
 *   GET  /api/leaderboard?limit=10[&user=login][&league=comet] -> { top, total, me? }  (CDN-cached for 10 s)
 *   POST /api/leaderboard            -> { entry, total, previousRank, checksLeft }
 *
 * Reading the board is public. Checking a rank requires GitHub sign-in. The
 * browser sends the user's GitHub access token as a Bearer header (and the
 * username it expects, for sessions that carry none); the server reads the
 * activity from GitHub's GraphQL API with that token, checks the token's owner
 * (`viewer`) is that user, and never stores the token. So nobody can rank
 * someone else. Only `vite dev` (no VERCEL env, no token) ranks any username,
 * using GITHUB_TOKEN from the server's environment.
 *
 * Score, tiers, XP and rank are computed in src/server/scoring.ts.
 * Limits: 3 checks per account per 24 h; an IP with more than 10 checks in
 * 10 minutes or 30 in 24 h is blocked for 24 h (see src/server/leaderboard.ts).
 *
 * Environment: DATABASE_URL (Neon Postgres; without it, production answers 503
 * and development uses an in-memory board). LEADERBOARD_SALT for hashing IPs
 * (falls back to BETTER_AUTH_SECRET). GITHUB_TOKEN for local development only.
 */
import { createHash } from "node:crypto";
import { checkRank, LeaderboardError, readBoard, type Store } from "../src/server/leaderboard.js";
import { fetchActivityStats } from "../src/server/githubStats.js";
import { isPeriod, LEAGUES, parseLeague, type Period } from "../src/server/scoring.js";
import { MemoryStore, NeonStore } from "../src/server/stores.js";
import { sessionLogin } from "./auth.js";

const env = process.env;
let store: Store | null | undefined;

function isProduction(): boolean {
  return env.VERCEL_ENV === "production" || (env.NODE_ENV === "production" && !!env.VERCEL);
}

export function getStore(): Store | null {
  if (store === undefined) {
    if (env.DATABASE_URL) store = new NeonStore(env.DATABASE_URL);
    else store = isProduction() ? null : new MemoryStore();
  }
  return store;
}

function bearer(req: Request): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

/** Client IP from Vercel's headers (first hop), hashed with a server-side salt. */
export function ipHash(req: Request): string {
  const forwarded = req.headers.get("x-vercel-forwarded-for") ?? req.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const salt = env.LEADERBOARD_SALT || env.BETTER_AUTH_SECRET || "gitbuddy-dev";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });
}

const notConfigured = () => json(503, { error: "not_configured", message: "The leaderboard isn't set up on this deployment yet." });

export async function GET(req: Request): Promise<Response> {
  const s = getStore();
  if (!s) return notConfigured();
  const params = new URL(req.url).searchParams;
  const limit = Number(params.get("limit") ?? 10);
  const user = (params.get("user") ?? "").trim().toLowerCase();
  const wanted = params.get("league");
  const league = parseLeague(wanted);
  if (wanted && !league) {
    return json(400, { error: "invalid_league", message: `Unknown league. Use one of: ${LEAGUES.join(", ")}.` });
  }
  const rawPeriod = (params.get("period") ?? "").trim().toLowerCase();
  if (rawPeriod && !isPeriod(rawPeriod)) {
    return json(400, { error: "invalid_period", message: "Period must be week, month, or year." });
  }
  const period: Period = rawPeriod ? (rawPeriod as Period) : "year";
  try {
    const board = await readBoard(s, limit, user || undefined, league ?? undefined, undefined, period);
    return json(200, board, { "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=30" });
  } catch {
    return json(500, { error: "server_error", message: "Couldn't load the leaderboard." });
  }
}

export async function POST(req: Request): Promise<Response> {
  const s = getStore();
  if (!s) return notConfigured();
  let body: { username?: unknown } = {};
  try {
    body = (await req.json()) as { username?: unknown };
  } catch {
    /* no body */
  }
  const typed = typeof body.username === "string" ? body.username.slice(0, 100) : null;
  // Who is checking: the session's login, else the typed username. Either way
  // the GitHub token must belong to that account (checked against `viewer`),
  // so nobody can rank someone else.
  let username = (await sessionLogin(req)) ?? typed;
  let token = bearer(req);
  let requireOwnToken = true;
  if (!token && !env.VERCEL) {
    // Local development only: rank any username with the server's token.
    username = typed ?? username;
    token = env.GITHUB_TOKEN ?? null;
    requireOwnToken = false;
    if (username && !token) {
      return json(503, { error: "github_unavailable", message: "Set GITHUB_TOKEN in .env to rank usernames in development." });
    }
  }
  if (!username || !token) {
    return json(401, { error: "sign_in_required", message: "Sign in with GitHub to check your rank." });
  }
  const githubToken = token;
  try {
    const result = await checkRank(s, { username, ipHash: ipHash(req) }, (login) =>
      fetchActivityStats(login, { token: githubToken, requireOwnToken }),
    );
    return json(200, result);
  } catch (err) {
    if (err instanceof LeaderboardError) {
      const headers: Record<string, string> = err.retryAfterSec ? { "Retry-After": String(err.retryAfterSec) } : {};
      return json(err.status, { error: err.code, message: err.message }, headers);
    }
    return json(500, { error: "server_error", message: "Something went wrong. Please try again." });
  }
}

/** Single entry point for the dev server (vite.config.ts). */
export async function handle(req: Request): Promise<Response> {
  if (req.method === "GET") return GET(req);
  if (req.method === "POST") return POST(req);
  return json(405, { error: "method_not_allowed", message: "Use GET or POST." }, { Allow: "GET, POST" });
}

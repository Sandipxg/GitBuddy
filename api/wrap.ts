/// <reference types="node" />
/**
 * GitHub Wrap link previews (T-050).
 *
 *   GET  /api/wrap?user=<login>[&year=2026]   -> image/png, 1200×627 (og:image)
 *   POST /api/wrap { year }                   -> save your own wrap's summary
 *
 * POST needs the GitBuddy session and the user's GitHub token as a Bearer
 * header: the server fetches the year from GitHub itself, checks the token
 * belongs to the signed-in user, and stores only the summary. Nobody can save
 * numbers for someone else. GET is public and cached at the CDN.
 */
import { cardPng } from "../src/server/cardPng.js";
import { buildWrap, defaultWrapYear, fetchWrapUser, parseWrapYear, WrapFetchError } from "../src/server/wrapData.js";
import { renderWrapImage, toSnapshot } from "../src/server/wrapImage.js";
import { getStore } from "./leaderboard.js";
import { rankAll } from "../src/server/leaderboard.js";
import { nearestMatch } from "../src/server/wrapMatch.js";
import { sessionLogin } from "./auth.js";
import { avatarData } from "./card.js";

const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

function png(status: number, svg: string, maxAge: number): Response {
  try {
    return new Response(new Uint8Array(cardPng(svg)), {
      status,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=86400`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(svg, { status, headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": `public, max-age=${maxAge}` } });
  }
}

/** `GET /api/wrap?match=1&user=…&c=&p=&r=&s=&d=&o=`: the nearest ranked developer ("Your GitBuddy", T-055). */
async function match(params: URLSearchParams): Promise<Response> {
  const json = (status: number, body: unknown, maxAge = 0) =>
    Response.json(body, { status, headers: { "Cache-Control": maxAge ? `public, max-age=${maxAge}, s-maxage=${maxAge}` : "no-store" } });
  const login = (params.get("user") ?? "").trim();
  if (!LOGIN_RE.test(login)) return json(400, { error: "invalid_user" });
  const n = (k: string) => Math.max(0, Math.min(1e7, Math.floor(Number(params.get(k)) || 0)));
  const store = getStore();
  if (!store) return json(503, { error: "not_configured" });
  try {
    const board = rankAll(await store.all());
    const m = nearestMatch(board, { login, contributions: n("c"), prs: n("p"), reviews: n("r"), longestStreak: n("s"), activeDays: n("d"), repos: n("o") });
    return json(200, { match: m }, 600);
  } catch {
    return json(500, { error: "server_error" });
  }
}

export async function GET(req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  if (params.get("match") === "1") return match(params);
  const login = (params.get("user") ?? "").trim().replace(/^@/, "");
  const year = parseWrapYear(params.get("year")) ?? defaultWrapYear();
  if (!LOGIN_RE.test(login)) return png(400, renderWrapImage(null, { login: "someone", year, avatar: null }), 60);
  const store = getStore();
  const snap = store ? await store.getWrap(login, year).catch(() => null) : null;
  const avatar = await avatarData(snap?.avatarUrl ?? `https://avatars.githubusercontent.com/${encodeURIComponent(login)}`);
  return png(200, renderWrapImage(snap, { login, year, avatar }), snap ? 3600 : 600);
}

export async function POST(req: Request): Promise<Response> {
  const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const store = getStore();
  if (!store) return json(503, { error: "not_configured", message: "Saving isn't set up on this deployment." });
  const login = await sessionLogin(req);
  if (!login) return json(401, { error: "sign_in_required", message: "Sign in with GitHub to save your wrap." });
  const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return json(401, { error: "sign_in_required", message: "Sign in with GitHub to save your wrap." });
  let body: { year?: unknown } = {};
  try {
    body = (await req.json()) as { year?: unknown };
  } catch {
    /* default year */
  }
  const year = parseWrapYear(String(body.year ?? "")) ?? defaultWrapYear();
  try {
    const { viewer, user } = await fetchWrapUser(login, year, { token });
    if (viewer?.toLowerCase() !== login.toLowerCase()) return json(403, { error: "token_mismatch", message: "You can only save your own wrap." });
    const snapshot = toSnapshot(buildWrap(user, year));
    await store.setWrap(snapshot);
    return json(200, { saved: true, year });
  } catch (err) {
    if (err instanceof WrapFetchError) return json(err.status || 502, { error: err.kind, message: err.message });
    return json(500, { error: "server_error", message: "Couldn't save your wrap. Please try again." });
  }
}

/** Single entry point for the dev server (vite.config.ts). */
export async function handle(req: Request): Promise<Response> {
  if (req.method === "GET") return GET(req);
  if (req.method === "POST") return POST(req);
  return new Response("Use GET or POST.", { status: 405, headers: { Allow: "GET, POST" } });
}

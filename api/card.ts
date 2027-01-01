/// <reference types="node" />
/**
 * GitBuddy rank card for GitHub profile READMEs (D-018).
 *
 *   GET /api/card?user=<login>[&theme=dark|light|transparent|high-contrast]               -> image/svg+xml
 *   GET /api/card?user=<login>[&theme=dark|light|transparent|high-contrast]&format=png    -> image/png (link previews)
 *   GET /api/card?user=<login>&format=prefs                     -> the user's card settings (JSON)
 *   POST /api/card  { prefs }                                    -> save your own settings (signed in, D-028)
 *
 * Public. Shows the user's rank, Pulse, league and badges from the board, or
 * an "isn't on the board yet" card. Cached at the CDN for 30 minutes.
 */
import { readEntry } from "../src/server/leaderboard.js";
import { parseCardTheme, renderCard, type CardTheme } from "../src/server/card.js";
import { cardPng } from "../src/server/cardPng.js";
import { getStore } from "./leaderboard.js";
import { sessionLogin } from "./auth.js";
import { DEFAULT_CARD_PREFS, parseCardPrefs } from "../src/server/cardPrefs.js";

const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

function svg(status: number, body: string, maxAge: number, png = false): Response {
  if (png) {
    try {
      return new Response(new Uint8Array(cardPng(body)), {
        status,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=86400`,
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      /* no renderer: fall back to the SVG */
    }
  }
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=86400`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
    },
  });
}

/** Avatar as a data: URI (GitHub's image proxy won't load images nested in an SVG). */
async function avatarData(url: string): Promise<string | null> {
  try {
    const u = new URL(url);
    if (u.hostname !== "avatars.githubusercontent.com") return null;
    u.searchParams.set("s", "112");
    const res = await fetch(u, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    if (!type.startsWith("image/")) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const login = (params.get("user") ?? "").trim().replace(/^@/, "");
  const asked = params.get("theme");
  const png = params.get("format") === "png";
  let theme: CardTheme = parseCardTheme(asked) ?? "dark";
  if (!LOGIN_RE.test(login)) {
    return svg(400, renderCard(null, { login: login.slice(0, 39) || "unknown", avatar: null, theme }), 60, png);
  }
  const store = getStore();
  if (!store) return svg(503, renderCard(null, { login, avatar: null, theme }), 60, png);
  if (params.get("format") === "prefs") {
    const prefs = (await store.getCardPrefs(login).catch(() => null)) ?? DEFAULT_CARD_PREFS;
    return Response.json(prefs, { headers: { "Cache-Control": "no-store" } });
  }
  try {
    const [data, prefs] = await Promise.all([readEntry(store, login), store.getCardPrefs(login).catch(() => null)]);
    // The link's ?theme wins; otherwise the theme the user picked for their card.
    if (!asked && prefs) theme = prefs.theme;
    const avatar = data ? await avatarData(data.entry.avatarUrl) : null;
    return svg(200, renderCard(data, { login, avatar, theme, prefs: prefs ?? undefined }), data ? 1800 : 300, png);
  } catch {
    return svg(500, renderCard(null, { login, avatar: null, theme }), 30, png);
  }
}

/** Saves the signed-in user's card settings. Only your own card, and only once you're on the board. */
export async function POST(req: Request): Promise<Response> {
  const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  const store = getStore();
  if (!store) return json(503, { error: "not_configured", message: "The leaderboard isn't set up on this deployment yet." });
  const login = await sessionLogin(req);
  if (!login) return json(401, { error: "sign_in_required", message: "Sign in with GitHub to customize your card." });
  let body: { prefs?: unknown } = {};
  try {
    body = (await req.json()) as { prefs?: unknown };
  } catch {
    return json(400, { error: "invalid_body", message: "Send { prefs } as JSON." });
  }
  const prefs = parseCardPrefs(body.prefs);
  try {
    if (!(await readEntry(store, login))) return json(404, { error: "not_ranked", message: "Check your rank first, then customize your card." });
    await store.setCardPrefs(login, prefs);
    return json(200, { prefs });
  } catch {
    return json(500, { error: "server_error", message: "Couldn't save your card. Please try again." });
  }
}

/** Single entry point for the dev server (vite.config.ts). */
export async function handle(req: Request): Promise<Response> {
  if (req.method === "GET") return GET(req);
  if (req.method === "POST") return POST(req);
  return new Response("Use GET or POST.", { status: 405, headers: { Allow: "GET, POST" } });
}

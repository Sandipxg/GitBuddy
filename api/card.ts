/// <reference types="node" />
/**
 * GitBuddy rank card for GitHub profile READMEs (D-018).
 *
 *   GET /api/card?user=<login>[&theme=dark|light]               -> image/svg+xml
 *   GET /api/card?user=<login>[&theme=dark|light]&format=png    -> image/png (link previews)
 *
 * Public. Shows the user's rank, Pulse, league and badges from the board, or
 * an "isn't on the board yet" card. Cached at the CDN for 30 minutes.
 */
import { readEntry } from "../src/server/leaderboard.js";
import { renderCard, type CardTheme } from "../src/server/card.js";
import { cardPng } from "../src/server/cardPng.js";
import { getStore } from "./leaderboard.js";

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
  const theme: CardTheme = params.get("theme") === "light" ? "light" : "dark";
  const png = params.get("format") === "png";
  if (!LOGIN_RE.test(login)) {
    return svg(400, renderCard(null, { login: login.slice(0, 39) || "unknown", avatar: null, theme }), 60, png);
  }
  const store = getStore();
  if (!store) return svg(503, renderCard(null, { login, avatar: null, theme }), 60, png);
  try {
    const data = await readEntry(store, login);
    const avatar = data ? await avatarData(data.entry.avatarUrl) : null;
    return svg(200, renderCard(data, { login, avatar, theme }), data ? 1800 : 300, png);
  } catch {
    return svg(500, renderCard(null, { login, avatar: null, theme }), 30, png);
  }
}

/** Single entry point for the dev server (vite.config.ts). */
export async function handle(req: Request): Promise<Response> {
  if (req.method === "GET") return GET(req);
  return new Response("Use GET.", { status: 405, headers: { Allow: "GET" } });
}

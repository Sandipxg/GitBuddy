/**
 * Vercel Routing Middleware: link previews for shared pages.
 *
 * Only for link-preview bots (LinkedIn, WhatsApp, X, Slack…) on shared
 * profile, compare, contributions and Repo Buddy links: serve index.html with
 * a title, description and image naming what was shared. Everyone else gets
 * the normal page untouched (the middleware returns nothing, so the request
 * continues).
 */
import { injectShareMeta, PREVIEW_BOT_RE, shareMeta } from "./src/server/shareMeta.js";

export const config = {
  matcher: ["/wrap/:path*", "/card/:path*", "/analyze/:path*", "/compare/:path*", "/contributions/:path*", "/repo/:path*"],
};

export default async function middleware(request: Request): Promise<Response | undefined> {
  if (!PREVIEW_BOT_RE.test(request.headers.get("user-agent") ?? "")) return undefined;
  const url = new URL(request.url);
  const meta = shareMeta(url.pathname, url.search);
  if (!meta) return undefined;
  try {
    const page = await fetch(new URL("/index.html", request.url));
    if (!page.ok) return undefined;
    return new Response(injectShareMeta(await page.text(), meta), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" },
    });
  } catch {
    return undefined;
  }
}

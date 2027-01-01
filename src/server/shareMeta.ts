/**
 * Link previews for shared GitBuddy pages (WhatsApp, LinkedIn, X, Slack…).
 * The app is a single page, so every URL serves the same index.html with the
 * same generic title. For preview bots, middleware.ts swaps in a title,
 * description and image that name the shared profile or repository.
 * Pure: no I/O, so it runs in the edge middleware and in tests.
 */

import { defaultWrapYear } from "./wrapData.js";

export const SITE = "https://gitbuddy-project.vercel.app";

/** Crawlers that build link previews. People get the normal page. */
export const PREVIEW_BOT_RE = /facebookexternalhit|facebot|linkedinbot|twitterbot|whatsapp|slackbot|discordbot|telegrambot|skypeuripreview|pinterest|redditbot|embedly|quora link preview|vkshare|googlebot|bingbot|applebot|iframely/i;

const LOGIN = "[a-z\\d](?:[a-z\\d]|-(?=[a-z\\d])){0,38}";
const NAME = "[\\w.-]{1,100}";
const seg = (re: string) => `(${re})`;

export interface ShareMeta {
  title: string;
  description: string;
  image: string;
  url: string;
  /** A wide image (the rank card): shown as a large preview. Otherwise a small square avatar. */
  large?: boolean;
}

const avatar = (login: string) => `https://github.com/${login}.png?size=400`;

/** Preview text for a shared path, or null when the generic preview fits. */
export function shareMeta(pathname: string, search = ""): ShareMeta | null {
  const path = pathname.replace(/\/+$/, "");
  const url = SITE + path;
  const w = new RegExp(`^/wrap/${seg(LOGIN)}$`, "i").exec(path);
  if (w) {
    const y = /[?&]year=(\d{4})\b/.exec(search)?.[1];
    const year = y ?? String(defaultWrapYear());
    return {
      title: `@${w[1]}'s ${year} GitHub Wrap`,
      description: `@${w[1]}'s year on GitHub as a story: contributions, longest streak, busiest month, top repos and languages, and their developer type. Sign in with GitHub on GitBuddy to see it and get yours.`,
      image: `${SITE}/api/wrap?user=${w[1]}&year=${year}`,
      url: y ? `${url}?year=${y}` : url,
      large: true,
    };
  }
  let m = new RegExp(`^/card/${seg(LOGIN)}$`, "i").exec(path);
  if (m) {
    return {
      title: `@${m[1]}'s GitBuddy card`,
      description: `@${m[1]}'s rank, Pulse, league and badges on the GitBuddy leaderboard. Sign in to see it, and check your own.`,
      image: `${SITE}/api/card?user=${m[1]}&format=png`,
      url,
      large: true,
    };
  }
  m = new RegExp(`^/analyze/${seg(LOGIN)}$`, "i").exec(path);
  if (m) {
    return {
      title: `@${m[1]} on GitBuddy: developer score and profile analysis`,
      description: `See @${m[1]}'s developer score, languages, activity timeline and repository health on GitBuddy.`,
      image: avatar(m[1]),
      url,
    };
  }
  m = new RegExp(`^/compare/${seg(LOGIN)}/${seg(LOGIN)}$`, "i").exec(path);
  if (m) {
    return {
      title: `@${m[1]} vs @${m[2]} on GitBuddy`,
      description: `Two GitHub developers side by side: ten metrics, a winner per metric and one scoreboard.`,
      image: avatar(m[1]),
      url,
    };
  }
  m = new RegExp(`^/contributions/${seg(LOGIN)}$`, "i").exec(path);
  if (m) {
    return {
      title: `@${m[1]}'s open-source contributions · GitBuddy`,
      description: `Merged pull requests to other people's projects, and the programs they count toward.`,
      image: avatar(m[1]),
      url,
    };
  }
  m = new RegExp(`^/repo/${seg(LOGIN)}/${seg(NAME)}$`, "i").exec(path);
  if (m) {
    return {
      title: `Is ${m[1]}/${m[2]} a good first contribution? · Repo Buddy`,
      description: `Repo Buddy's beginner-friendliness verdict for ${m[1]}/${m[2]}: activity, maintainer response, newcomer issues and docs.`,
      image: avatar(m[1]),
      url,
    };
  }
  return null;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** index.html with the page title and its Open Graph / Twitter tags replaced. */
export function injectShareMeta(html: string, meta: ShareMeta): string {
  const set = (attr: "property" | "name", key: string, value: string) => (h: string) =>
    h.replace(new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`, "i"), `$1${esc(value)}$2`);
  const steps = [
    (h: string) => h.replace(/<title>[^<]*<\/title>/i, `<title>${esc(meta.title)}</title>`),
    set("name", "description", meta.description),
    set("property", "og:url", meta.url),
    set("property", "og:title", meta.title),
    set("property", "og:description", meta.description),
    set("property", "og:image", meta.image),
    set("name", "twitter:url", meta.url),
    set("name", "twitter:title", meta.title),
    set("name", "twitter:description", meta.description),
    set("name", "twitter:image", meta.image),
    // A square avatar reads better as a small card; the rank card is wide, so it gets the large preview.
    set("name", "twitter:card", meta.large ? "summary_large_image" : "summary"),
  ];
  return steps.reduce((h, f) => f(h), html);
}

/**
 * Pre-written posts for sharing a GitHub Wrap (T-057): the highlights of the
 * year and a line inviting others to open the link and get their own.
 */
import { formatNumber } from "./format";
import { MONTHS, type Wrap } from "./wrap";

export interface ShareTexts {
  /** LinkedIn and "copy post text": the full post, with the link and hashtags. */
  long: string;
  /** X: fits in 280 characters together with the link X adds. */
  short: string;
}

const INVITE = "Curious what your year looks like? Get your own GitHub Wrap 👇";

export function wrapShareTexts(w: Wrap, url: string, own: boolean): ShareTexts {
  const year = w.partial ? `${w.year} so far` : String(w.year);
  const who = own ? "My" : `@${w.login}'s`;
  const lines = [
    `📈 ${formatNumber(w.total)} contributions across ${formatNumber(w.activeDays)} active days`,
    w.longestStreak > 1 ? `🔥 Longest streak: ${formatNumber(w.longestStreak)} days in a row` : null,
    w.total > 0 ? `📅 Busiest month: ${MONTHS[w.busiestMonth]}` : null,
    w.languages[0] ? `💻 Mostly ${w.languages[0].name}` : null,
    w.mergedPrs > 0 ? `🔀 ${formatNumber(w.mergedPrs)} pull requests merged` : null,
    `🏷️ Developer type: ${w.archetype.title}`,
  ].filter(Boolean);
  const long = [`${who} ${year} on GitHub, wrapped 🎁`, "", ...lines, "", INVITE, url, "", "#GitHubWrap #GitBuddy #OpenSource"].join("\n");
  const head = own ? `My ${year} on GitHub` : `@${w.login}'s ${year} on GitHub`;
  let short = `${head}: ${formatNumber(w.total)} contributions, a ${formatNumber(w.longestStreak)}-day streak and "${w.archetype.title}" 🎁\n\nWhat does your year look like? Get your own GitHub Wrap 👇`;
  // X counts every link as 23 characters; keep room for it.
  if (short.length > 250) short = `${head}, wrapped 🎁 What does your year look like? Get your own GitHub Wrap 👇`;
  return { long, short };
}

/** LinkedIn's post composer with the text filled in; LinkedIn builds the link's preview card from the URL in the text. */
export const linkedInComposeUrl = (text: string) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;

/**
 * Where "Share on LinkedIn" goes. Android: an intent that opens LinkedIn's composer link in the
 * LinkedIn app (the web composer when the app isn't there). Elsewhere: the composer link, which iOS
 * hands to the LinkedIn app when it's installed.
 */
export function linkedInHref(text: string, ua = typeof navigator === "undefined" ? "" : navigator.userAgent): { href: string; newTab: boolean } {
  const web = linkedInComposeUrl(text);
  if (/Android/i.test(ua)) {
    // Open LinkedIn's own composer link in the LinkedIn app (a web link the app accepts, so Chrome and
    // Brave allow it); without the app, the browser opens the composer on the web.
    const path = web.replace(/^https:\/\//, "");
    const intent = `intent://${path}#Intent;scheme=https;package=com.linkedin.android;S.browser_fallback_url=${encodeURIComponent(web)};end`;
    return { href: intent, newTab: false };
  }
  const ios = /iPhone|iPad|iPod/i.test(ua);
  return { href: web, newTab: !ios };
}

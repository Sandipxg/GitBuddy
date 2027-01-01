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

/** Matches what the link opens: the wrap as a story, then a "Get your Wrap" button for the visitor's own year. */
const invite = (own: boolean) => `Watch ${own ? "my" : "the"} whole year as a story, then tap "Get your Wrap" to see yours 👇`;

export function wrapShareTexts(w: Wrap, url: string, own: boolean): ShareTexts {
  const year = w.partial ? `${w.year} so far` : String(w.year);
  const who = own ? "My" : `@${w.login}'s`;
  const lines = [
    `📈 ${formatNumber(w.total)} contributions across ${formatNumber(w.activeDays)} active days`,
    w.longestStreak > 1 ? `🔥 Longest streak: ${formatNumber(w.longestStreak)} days in a row` : null,
    w.total > 0 ? `📅 Busiest month: ${MONTHS[w.busiestMonth]}` : null,
    w.languages[0] ? `💻 Mostly ${w.languages[0].name}` : null,
    prLine(w),
    `🏷️ Developer type: ${w.archetype.title}`,
  ].filter(Boolean);
  const long = [`${who} ${year} on GitHub, wrapped 🎁`, "", ...lines, "", invite(own), url, "", "#GitHubWrap #GitBuddy #OpenSource"].join("\n");
  const head = own ? `My ${year} on GitHub` : `@${w.login}'s ${year} on GitHub`;
  let short = `${head}: ${formatNumber(w.total)} contributions, a ${formatNumber(w.longestStreak)}-day streak and "${w.archetype.title}" 🎁\n\nWatch it, then get your own GitHub Wrap 👇`;
  // X counts every link as 23 characters; keep room for it.
  if (short.length > 250) short = `${head}, wrapped 🎁 Watch it, then get your own GitHub Wrap 👇`;
  return { long, short };
}

/** Same numbers as the "Working with others" page: all pull requests of the year, and the merged share of those GitHub lists. */
function prLine(w: Wrap): string | null {
  if (w.prs <= 0) return null;
  const rate = w.prsSampled ? Math.round((w.mergedPrs / w.prsSampled) * 100) : null;
  return `🔀 ${formatNumber(w.prs)} pull request${w.prs === 1 ? "" : "s"}${rate !== null ? `, ${rate}% merged` : ""}`;
}

/** LinkedIn's post composer with the text filled in; LinkedIn builds the link's preview card from the URL in the text. */
export const linkedInComposeUrl = (text: string) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;

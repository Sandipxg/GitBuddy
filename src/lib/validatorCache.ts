/**
 * Remembers GitHub's responses with their validator (ETag or Last-Modified), so asking for the same URL
 * again can be a conditional request. If nothing changed, GitHub replies 304 without a body, which
 * doesn't count against a signed-in user's limit, and the remembered body is used.
 */

interface CachedResponse {
  /** The conditional request header to send, and its value. */
  header: "If-None-Match" | "If-Modified-Since";
  value: string;
  /** JSON text, so every caller parses its own copy. */
  body: string;
}

const STORAGE_KEY = "gpa-etag-cache";
/** The bundle's file name has a content hash, so bodies slimmed by an older build are ignored after a deploy. */
const BUILD = import.meta.url;
const SAVE_DELAY = 1000;

export const MAX_ENTRIES = 200;
/** For scale: a page of 100 slimmed repositories is about 60,000 characters. */
export const MAX_BODY_CHARS = 200_000;
/** Holds two 500-repo profiles. sessionStorage fits about 5 million, and the query cache needs most of it. */
export const MAX_TOTAL_CHARS = 600_000;

/** By URL, longest unused first. */
let entries = new Map<string, CachedResponse>();
/** The token these responses were fetched with, null until the first signed-in request. Never stored. */
let ownerToken: string | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function load() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    if (stored?.build === BUILD) entries = new Map(stored.entries);
  } catch {
    /* unreadable or unavailable: start empty */
  }
}

function save() {
  // After a reload the account may be another one. An ETag only matches the exact response GitHub would
  // send that account, so those copies are safe. Last-Modified is the same date for every account.
  const safe = [...entries].filter(([, cached]) => cached.header === "If-None-Match");
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ build: BUILD, entries: safe }));
  } catch {
    // Full or blocked. Memory still has everything, and the query cache needs the space more.
    removeStored();
  }
}

function removeStored() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** The remembered response for a URL, or null. */
export function readCached(url: string, token: string | null | undefined): CachedResponse | null {
  // GitHub counts anonymous 304s like any other request, so there is nothing to save without a token.
  if (!token) return null;
  if (token !== ownerToken) {
    // Another account can see other fields, so it starts empty. After a reload the owner is unknown.
    if (ownerToken === null) load();
    else clearValidatorCache();
    ownerToken = token;
  }
  const cached = entries.get(url);
  if (!cached) return null;
  entries.delete(url);
  entries.set(url, cached);
  return cached;
}

/** Remembers a 200 that has a validator. Search and /rate_limit send none, so they are never kept. */
export function writeCached(
  url: string,
  token: string | null | undefined,
  res: Pick<Response, "status" | "headers">,
  data: unknown,
) {
  // A response that lands after sign-out or a change of account must not get in.
  if (!token || token !== ownerToken || res.status !== 200) return;
  const etag = res.headers.get("etag");
  const value = etag ?? res.headers.get("last-modified");
  if (!value) return;

  const body = JSON.stringify(data);
  entries.delete(url);
  if (body.length <= MAX_BODY_CHARS) {
    entries.set(url, { header: etag ? "If-None-Match" : "If-Modified-Since", value, body });
  }

  let total = 0;
  for (const cached of entries.values()) total += cached.body.length;
  for (const [oldest, cached] of entries) {
    if (entries.size <= MAX_ENTRIES && total <= MAX_TOTAL_CHARS) break;
    entries.delete(oldest);
    total -= cached.body.length;
  }

  // Every save writes the whole cache, and a repository report brings a dozen responses: save once, after the last.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, SAVE_DELAY);
}

/** Forgets everything, in memory and in sessionStorage. */
export function clearValidatorCache() {
  clearTimeout(saveTimer);
  entries = new Map();
  ownerToken = null;
  removeStored();
}

/**
 * Sits between `request()` and `fetch` for GitHub GETs:
 * - identical concurrent requests share one network call,
 * - at most `MAX_CONCURRENT_REQUESTS` calls are in flight,
 * - a secondary (burst) limit with `Retry-After` is retried once.
 * Nothing is cached: a flight is forgotten as soon as it settles.
 */

export const MAX_CONCURRENT_REQUESTS = 5;
/** Longest we wait before the single retry, whatever `Retry-After` says. */
export const MAX_RETRY_DELAY_MS = 10_000;

export interface SharedResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  /** Raw body, so every caller parses its own copy. */
  text: string;
  /** Headers of the limited response that was retried, if there was one. */
  retriedHeaders: Headers | null;
}

export interface SendOptions {
  headers: Record<string, string>;
  token?: string | null;
  signal?: AbortSignal;
  fetchImpl: typeof fetch;
}

interface Flight {
  promise: Promise<SharedResponse>;
  controller: AbortController;
  /** Callers still waiting for the result. */
  waiting: number;
}

// Keyed by fetch implementation first, so an injected fetch never shares with the real one.
const flights = new WeakMap<typeof fetch, Map<string, Flight>>();

let active = 0;
const queue: (() => void)[] = [];

const abortError = () => new DOMException("The operation was aborted.", "AbortError");

/** Resolves once a request slot is free; rejects (and leaves the queue) if aborted first. */
function acquire(signal: AbortSignal): Promise<void> {
  if (active < MAX_CONCURRENT_REQUESTS) {
    active++;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const start = () => {
      signal.removeEventListener("abort", cancel);
      resolve();
    };
    const cancel = () => {
      queue.splice(queue.indexOf(start), 1);
      reject(abortError());
    };
    signal.addEventListener("abort", cancel, { once: true });
    queue.push(start);
  });
}

/** Hands the slot to the next queued request, or frees it. */
function release(): void {
  const next = queue.shift();
  if (next) next();
  else active--;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const cancel = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, ms);
    signal.addEventListener("abort", cancel, { once: true });
  });
}

/** How long to wait before retrying, or null when this response mustn't be retried. */
function retryDelay(res: Response): number | null {
  if (res.status !== 403 && res.status !== 429) return null;
  // Primary limit: nothing left until the window resets.
  if (res.headers.get("x-ratelimit-remaining") === "0") return null;
  const header = res.headers.get("retry-after");
  if (header === null) return null;
  const seconds = Number(header);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
}

async function run(url: string, headers: Record<string, string>, fetchImpl: typeof fetch, signal: AbortSignal): Promise<SharedResponse> {
  await acquire(signal);
  // The slot is held through the retry wait, so queued requests back off too.
  try {
    let res = await fetchImpl(url, { headers, signal });
    let retriedHeaders: Headers | null = null;
    const delay = retryDelay(res);
    if (delay !== null) {
      retriedHeaders = res.headers;
      await sleep(delay, signal);
      res = await fetchImpl(url, { headers, signal });
    }
    const text = await res.text();
    return { status: res.status, ok: res.ok, headers: res.headers, text, retriedHeaders };
  } finally {
    release();
  }
}

/** GET `url`, joining an identical request (same URL, token and validator) if one is already in flight. */
export function scheduledGet(url: string, { headers, token, signal, fetchImpl }: SendOptions): Promise<SharedResponse> {
  if (signal?.aborted) return Promise.reject(abortError());

  let byKey = flights.get(fetchImpl);
  if (!byKey) flights.set(fetchImpl, (byKey = new Map()));
  // A 304 only helps a caller that has the copy it stands for, so the validator is part of the key.
  const validator = headers["If-None-Match"] ?? headers["If-Modified-Since"] ?? "";
  const key = `${token ?? ""} ${url} ${validator}`;

  let flight = byKey.get(key);
  if (!flight) {
    const controller = new AbortController();
    const map = byKey;
    const created: Flight = {
      controller,
      waiting: 0,
      promise: run(url, headers, fetchImpl, controller.signal).finally(() => {
        if (map.get(key) === created) map.delete(key);
      }),
    };
    map.set(key, created);
    flight = created;
  }

  const shared = flight;
  const map = byKey;
  shared.waiting++;

  return new Promise((resolve, reject) => {
    const leave = () => {
      reject(abortError());
      if (--shared.waiting > 0) return;
      // Nobody wants the result any more: cancel it, and let a new caller start afresh.
      if (map.get(key) === shared) map.delete(key);
      shared.controller.abort();
    };
    signal?.addEventListener("abort", leave, { once: true });
    shared.promise.then(
      (value) => {
        signal?.removeEventListener("abort", leave);
        resolve(value);
      },
      (error: unknown) => {
        signal?.removeEventListener("abort", leave);
        reject(error);
      },
    );
  });
}

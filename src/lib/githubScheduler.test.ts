import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRateLimit, fetchUser, GitHubApiError } from "./github";
import { MAX_CONCURRENT_REQUESTS, MAX_RETRY_DELAY_MS, scheduledGet } from "./githubScheduler";

const URL_A = "https://api.github.com/users/a";

const ok = (body: unknown = { login: "octocat" }, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers });

const limited = (headers: Record<string, string>, status = 403) =>
  new Response(JSON.stringify({ message: "You have exceeded a secondary rate limit." }), { status, headers });

const rate = (remaining: number) => ({
  "x-ratelimit-limit": "60",
  "x-ratelimit-remaining": String(remaining),
  "x-ratelimit-reset": "1800000000",
});

/** A fetch whose calls stay pending until the test answers them; honours abort like the real one. */
function manualFetch() {
  const calls: { url: string; signal: AbortSignal; respond: (res: Response) => void }[] = [];
  const fetchImpl = vi.fn(
    (url: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init!.signal!;
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        calls.push({ url: String(url), signal, respond: resolve });
      }),
  );
  return { calls, fetchImpl: fetchImpl as unknown as typeof fetch };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const get = (url: string, fetchImpl: typeof fetch, signal?: AbortSignal, token?: string) =>
  scheduledGet(url, { headers: {}, fetchImpl, signal, token });

afterEach(() => {
  vi.useRealTimers();
});

describe("sharing identical requests", () => {
  it("makes one network call and gives each caller its own parsed result", async () => {
    const { calls, fetchImpl } = manualFetch();
    const first = fetchUser("octocat", { fetchImpl });
    const second = fetchUser("octocat", { fetchImpl });
    await flush();
    expect(calls).toHaveLength(1);

    calls[0].respond(ok());
    const [a, b] = await Promise.all([first, second]);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
  });

  it("does not share between different tokens", async () => {
    const { calls, fetchImpl } = manualFetch();
    const both = [get(URL_A, fetchImpl, undefined, "one"), get(URL_A, fetchImpl, undefined, "two")];
    await flush();
    expect(calls).toHaveLength(2);
    calls.forEach((c) => c.respond(ok()));
    await Promise.all(both);
  });

  it("starts again once the previous request has finished", async () => {
    const fetchImpl = vi.fn(async () => ok()) as unknown as typeof fetch;
    await get(URL_A, fetchImpl);
    await get(URL_A, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe("aborting", () => {
  it("lets one caller leave without cancelling the others", async () => {
    const { calls, fetchImpl } = manualFetch();
    const leaver = new AbortController();
    const gone = get(URL_A, fetchImpl, leaver.signal);
    const stays = get(URL_A, fetchImpl);
    await flush();

    leaver.abort();
    await expect(gone).rejects.toMatchObject({ name: "AbortError" });
    expect(calls[0].signal.aborted).toBe(false);

    calls[0].respond(ok());
    await expect(stays).resolves.toMatchObject({ status: 200 });
  });

  it("cancels the shared request once every caller has left, and starts afresh afterwards", async () => {
    const { calls, fetchImpl } = manualFetch();
    const one = new AbortController();
    const two = new AbortController();
    const results = Promise.allSettled([get(URL_A, fetchImpl, one.signal), get(URL_A, fetchImpl, two.signal)]);
    await flush();

    one.abort();
    two.abort();
    expect(calls[0].signal.aborted).toBe(true);
    await results;

    const next = get(URL_A, fetchImpl);
    await flush();
    expect(calls).toHaveLength(2);
    calls[1].respond(ok());
    await next;
  });

  it("never starts a request whose signal is already aborted", async () => {
    const { calls, fetchImpl } = manualFetch();
    await expect(get(URL_A, fetchImpl, AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toHaveLength(0);
  });
});

describe("concurrency cap", () => {
  it("queues requests beyond the cap and skips queued ones that are aborted", async () => {
    const { calls, fetchImpl } = manualFetch();
    const controller = new AbortController();
    const running = Array.from({ length: MAX_CONCURRENT_REQUESTS }, (_, i) => get(`${URL_A}${i}`, fetchImpl));
    const dropped = get(`${URL_A}-dropped`, fetchImpl, controller.signal);
    const queued = get(`${URL_A}-queued`, fetchImpl);
    await flush();
    expect(calls).toHaveLength(MAX_CONCURRENT_REQUESTS);

    controller.abort();
    await expect(dropped).rejects.toMatchObject({ name: "AbortError" });

    calls[0].respond(ok());
    await flush();
    expect(calls).toHaveLength(MAX_CONCURRENT_REQUESTS + 1);
    expect(calls.at(-1)!.url).toBe(`${URL_A}-queued`);

    calls.slice(1).forEach((c) => c.respond(ok()));
    await Promise.all([...running, queued]);
  });
});

describe("secondary rate limit", () => {
  it("waits for Retry-After, retries once and reports both responses", async () => {
    vi.useFakeTimers();
    const onRateLimit = vi.fn();
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(limited({ "retry-after": "2", ...rate(50) }))
      .mockResolvedValueOnce(ok({ resources: { core: { limit: 60, remaining: 49, reset: 1 } } }, rate(49)));

    const result = fetchRateLimit({ fetchImpl: fetchImpl as unknown as typeof fetch, onRateLimit });
    await vi.advanceTimersByTimeAsync(1999);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(result).resolves.toMatchObject({ remaining: 49 });
    expect(onRateLimit.mock.calls.map(([info]) => info.remaining)).toEqual([50, 49]);
  });

  it("surfaces rate_limited after one retry, capping the wait", async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn(async () => limited({ "retry-after": "3600" }, 429));

    const result = fetchUser("octocat", { fetchImpl: fetchImpl as unknown as typeof fetch }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(MAX_RETRY_DELAY_MS);

    const error = (await result) as GitHubApiError;
    expect(error.kind).toBe("rate_limited");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["the primary limit is used up", { "retry-after": "1", ...rate(0) }],
    ["there is no Retry-After", rate(40)],
    ["Retry-After is not a number", { "retry-after": "soon", ...rate(40) }],
  ])("does not retry when %s", async (_, headers) => {
    const onRateLimit = vi.fn();
    const fetchImpl = vi.fn(async () => limited(headers as Record<string, string>));
    await expect(fetchUser("octocat", { fetchImpl: fetchImpl as unknown as typeof fetch, onRateLimit })).rejects.toMatchObject({
      kind: "rate_limited",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(onRateLimit).toHaveBeenCalledTimes(1);
  });

  it("drops the pending retry when the caller aborts while waiting", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const fetchImpl = vi.fn(async () => limited({ "retry-after": "5" }));
    const result = get(URL_A, fetchImpl as unknown as typeof fetch, controller.signal).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1000);

    controller.abort();
    await vi.advanceTimersByTimeAsync(MAX_RETRY_DELAY_MS);

    expect(await result).toMatchObject({ name: "AbortError" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

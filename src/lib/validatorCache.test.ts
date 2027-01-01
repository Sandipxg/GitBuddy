import {
  clearValidatorCache,
  MAX_BODY_CHARS,
  MAX_ENTRIES,
  MAX_TOTAL_CHARS,
  readCached,
  writeCached,
} from "./validatorCache";

const KEY = "gpa-etag-cache";
const TOKEN = "gho_first";

function response(headers: Record<string, string>, status = 200) {
  return new Response(null, { status, headers });
}

/** Reads first, like request() does, because the first read decides whose cache this is. */
function store(url: string, data: unknown, headers: Record<string, string> = { etag: `"${url}"` }, token = TOKEN) {
  readCached(url, token);
  writeCached(url, token, response(headers), data);
}

/** The module as it is after a page reload: empty memory, same sessionStorage. */
async function reload() {
  vi.advanceTimersByTime(1000);
  vi.resetModules();
  return import("./validatorCache");
}

beforeEach(() => {
  vi.useFakeTimers();
  clearValidatorCache();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("validator cache", () => {
  it("keeps a response with its ETag, or with Last-Modified when there is none", () => {
    store("/a", { n: 1 }, { etag: 'W/"abc"', "last-modified": "Tue, 22 Dec 2026 12:43:17 GMT" });
    store("/b", { n: 2 }, { "last-modified": "Tue, 22 Dec 2026 12:43:17 GMT" });

    expect(readCached("/a", TOKEN)).toEqual({ header: "If-None-Match", value: 'W/"abc"', body: '{"n":1}' });
    expect(readCached("/b", TOKEN)).toMatchObject({ header: "If-Modified-Since", value: "Tue, 22 Dec 2026 12:43:17 GMT" });
  });

  it("skips responses without a validator, other statuses and anonymous requests", () => {
    store("/search", { n: 1 }, {});
    store("/anonymous", { n: 1 }, { etag: '"x"' }, "");
    readCached("/partial", TOKEN);
    writeCached("/partial", TOKEN, response({ etag: '"x"' }, 206), { n: 1 });

    expect(readCached("/search", TOKEN)).toBeNull();
    expect(readCached("/anonymous", "")).toBeNull();
    expect(readCached("/partial", TOKEN)).toBeNull();
  });

  it("starts empty when the token changes, and stays empty when it changes back", () => {
    store("/a", { email: "first@example.com" });

    expect(readCached("/a", "gho_second")).toBeNull();
    expect(readCached("/a", TOKEN)).toBeNull();
  });

  it("ignores a response that lands after sign-out or a change of account", () => {
    readCached("/a", TOKEN);
    clearValidatorCache();
    writeCached("/a", TOKEN, response({ etag: '"a"' }), { n: 1 });
    vi.advanceTimersByTime(1000);
    expect(sessionStorage.getItem(KEY)).toBeNull();

    readCached("/a", "gho_second");
    writeCached("/a", TOKEN, response({ etag: '"a"' }), { n: 1 });
    expect(readCached("/a", "gho_second")).toBeNull();
  });

  it("drops the longest unused entry when there are too many", () => {
    for (let i = 0; i < MAX_ENTRIES; i++) store(`/${i}`, i);
    readCached("/0", TOKEN);
    store("/one-more", 1);

    expect(readCached("/0", TOKEN)).not.toBeNull();
    expect(readCached("/1", TOKEN)).toBeNull();
    expect(readCached("/2", TOKEN)).not.toBeNull();
  });

  it("stays under the total size and skips bodies that are too large", () => {
    const large = "x".repeat(MAX_BODY_CHARS - 2);
    const fits = Math.floor(MAX_TOTAL_CHARS / MAX_BODY_CHARS);
    for (let i = 0; i <= fits; i++) store(`/${i}`, large);
    expect(readCached("/0", TOKEN)).toBeNull();
    expect(readCached("/1", TOKEN)).not.toBeNull();

    // The older, smaller copy must go too: its ETag is out of date.
    store("/grew", "small");
    store("/grew", `${large}x`);
    expect(readCached("/grew", TOKEN)).toBeNull();
  });

  it("survives a reload, except for Last-Modified copies, which another account could match", async () => {
    store("/etag", { n: 1 });
    store("/date", { n: 2 }, { "last-modified": "Tue, 22 Dec 2026 12:43:17 GMT" });

    const page = await reload();

    expect(page.readCached("/etag", TOKEN)).toMatchObject({ body: '{"n":1}' });
    expect(page.readCached("/date", TOKEN)).toBeNull();
  });

  it("saves once for a burst of responses", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    for (let i = 0; i < 12; i++) store(`/${i}`, i);
    vi.advanceTimersByTime(1000);
    expect(setItem).toHaveBeenCalledTimes(1);
  });

  it("starts empty after a deploy or with unreadable storage", async () => {
    store("/a", { n: 1 });
    vi.advanceTimersByTime(1000);
    const saved = JSON.parse(sessionStorage.getItem(KEY)!);

    sessionStorage.setItem(KEY, JSON.stringify({ ...saved, build: "https://example.com/assets/index-older.js" }));
    expect((await reload()).readCached("/a", TOKEN)).toBeNull();

    sessionStorage.setItem(KEY, "{not json");
    expect((await reload()).readCached("/a", TOKEN)).toBeNull();
  });

  it("works from memory when sessionStorage is full, and gives its space back", () => {
    store("/a", { n: 1 });
    vi.advanceTimersByTime(1000);
    expect(sessionStorage.getItem(KEY)).not.toBeNull();

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    store("/b", { n: 2 });
    vi.advanceTimersByTime(1000);

    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readCached("/a", TOKEN)).not.toBeNull();
    expect(readCached("/b", TOKEN)).not.toBeNull();
  });

  it("works from memory when sessionStorage is blocked", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException("Access is denied.", "SecurityError");
      });
    }
    clearValidatorCache();
    store("/a", { n: 1 });
    vi.advanceTimersByTime(1000);
    expect(readCached("/a", TOKEN)).not.toBeNull();
  });

  it("forgets memory, storage and the pending save when cleared", () => {
    store("/a", { n: 1 });
    vi.advanceTimersByTime(1000);
    store("/b", { n: 2 });
    clearValidatorCache();
    vi.advanceTimersByTime(1000);

    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readCached("/a", TOKEN)).toBeNull();
    expect(readCached("/b", TOKEN)).toBeNull();
  });
});

import { QueryClient, dehydrate } from "@tanstack/react-query";
import {
  clearPersistedQueryCache,
  QUERY_CACHE_KEY,
  queryClient,
  queryPersister,
  shouldPersistQuery,
} from "./queryClient";

describe("query cache persistence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();
    queryClient.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("clears the in-memory and persisted query caches", async () => {
    const cacheDelete = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("caches", { delete: cacheDelete });

    queryClient.setQueryData(["github-profile", "octocat"], { login: "octocat" });
    localStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{"queries":[]}}');
    sessionStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{"queries":[]}}');

    await clearPersistedQueryCache();

    expect(queryClient.getQueryData(["github-profile", "octocat"])).toBeUndefined();
    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(cacheDelete).toHaveBeenCalledWith("github-api-cache");
  });

  it("remains safe when browser storage is unavailable", async () => {
    queryClient.setQueryData(["github-profile", "private"], { login: "private" });

    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Storage unavailable");
    });

    await expect(clearPersistedQueryCache()).resolves.toBeUndefined();
    expect(queryClient.getQueryData(["github-profile", "private"])).toBeUndefined();
  });

  it("excludes queries with meta.persist === false from persistence", () => {
    queryClient.setQueryData(["profile", "octocat", "anon"], { login: "octocat" });
    queryClient.setQueryDefaults(["profile", "octocat", "auth"], { meta: { persist: false } });
    queryClient.setQueryData(["profile", "octocat", "auth"], { login: "octocat" });

    const publicQuery = queryClient.getQueryCache().find({ queryKey: ["profile", "octocat", "anon"] });
    const authQuery = queryClient.getQueryCache().find({ queryKey: ["profile", "octocat", "auth"] });

    expect(publicQuery).toBeDefined();
    expect(authQuery).toBeDefined();
    expect(shouldPersistQuery(publicQuery!)).toBe(true);
    expect(shouldPersistQuery(authQuery!)).toBe(false);
  });

  it("drops the oldest entries when storage is full", async () => {
    const client = new QueryClient();
    client.setQueryData(["profile", "old"], "x".repeat(6000), { updatedAt: 1 });
    client.setQueryData(["profile", "new"], "x".repeat(6000), { updatedAt: 2 });

    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (value.length > 10_000) {
        throw new DOMException("full", "QuotaExceededError");
      }
      setItem.call(this, key, value);
    });

    await queryPersister!.persistClient({
      timestamp: 0,
      buster: "",
      clientState: dehydrate(client),
    });

    await vi.runAllTimersAsync();

    const saved = await queryPersister!.restoreClient();

    expect(saved?.clientState.queries.map((query) => query.queryKey)).toEqual([
      ["profile", "new"],
    ]);
  });
});

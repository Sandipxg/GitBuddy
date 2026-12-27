import { clearPersistedQueryCache, QUERY_CACHE_KEY, queryClient, shouldPersistQuery } from "./queryClient";

describe("query cache persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    queryClient.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
    const getItem = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Storage unavailable");
    });

    await expect(clearPersistedQueryCache()).resolves.toBeUndefined();
    expect(queryClient.getQueryData(["github-profile", "private"])).toBeUndefined();

    getItem.mockRestore();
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
});

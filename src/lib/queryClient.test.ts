import { clearPersistedQueryCache, QUERY_CACHE_KEY, queryClient } from "./queryClient";

describe("query cache persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    queryClient.clear();
  });

  it("clears the in-memory and persisted query caches", async () => {
    queryClient.setQueryData(["github-profile", "octocat"], { login: "octocat" });
    localStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{"queries":[]}}');
    sessionStorage.setItem(QUERY_CACHE_KEY, '{"clientState":{"queries":[]}}');

    await clearPersistedQueryCache();

    expect(queryClient.getQueryData(["github-profile", "octocat"])).toBeUndefined();
    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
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
});

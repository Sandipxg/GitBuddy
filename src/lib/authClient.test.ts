const authMocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  setToken: vi.fn(),
}));

vi.mock("better-auth/react", () => ({
  createAuthClient: () => ({
    signOut: authMocks.signOut,
    signIn: { social: vi.fn() },
    useSession: vi.fn(),
    getAccessToken: vi.fn(),
  }),
}));

vi.mock("better-auth/client/plugins", () => ({
  inferAdditionalFields: vi.fn(() => ({})),
}));

vi.mock("../stores/auth", () => ({
  useAuthStore: {
    getState: () => ({ setToken: authMocks.setToken }),
  },
}));

import { signOut } from "./authClient";
import { QUERY_CACHE_KEY, queryClient } from "./queryClient";
import { clearValidatorCache, readCached, writeCached } from "./validatorCache";

describe("signOut", () => {
  const url = "https://api.github.com/users/octocat";

  beforeEach(() => {
    authMocks.signOut.mockReset();
    authMocks.signOut.mockResolvedValue(undefined);
    authMocks.setToken.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    queryClient.clear();
    clearValidatorCache();
  });

  it("removes the persisted query cache, validator cache, and clears the in-memory client", async () => {
    queryClient.setQueryData(["github-profile", "octocat"], { login: "octocat" });
    localStorage.setItem(QUERY_CACHE_KEY, "cached-data");
    sessionStorage.setItem(QUERY_CACHE_KEY, "cached-data");
    readCached(url, "abc");
    writeCached(url, "abc", new Response(null, { headers: { etag: '"1"' } }), { login: "octocat" });
    expect(readCached(url, "abc")).not.toBeNull();

    await signOut();

    expect(authMocks.signOut).toHaveBeenCalledOnce();
    expect(authMocks.setToken).toHaveBeenCalledWith(null);
    expect(queryClient.getQueryData(["github-profile", "octocat"])).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage).toHaveLength(0);
    expect(readCached(url, "abc")).toBeNull();
  });

  it("clears local authentication and cached data even if server sign-out fails", async () => {
    queryClient.setQueryData(["github-profile", "octocat"], { login: "octocat" });
    localStorage.setItem(QUERY_CACHE_KEY, "cached-data");
    sessionStorage.setItem(QUERY_CACHE_KEY, "cached-data");
    readCached(url, "abc");
    writeCached(url, "abc", new Response(null, { headers: { etag: '"1"' } }), { login: "octocat" });
    expect(readCached(url, "abc")).not.toBeNull();

    authMocks.signOut.mockRejectedValueOnce(new Error("server sign-out failed"));

    await expect(signOut()).rejects.toThrow("server sign-out failed");

    expect(authMocks.setToken).toHaveBeenCalledWith(null);
    expect(queryClient.getQueryData(["github-profile", "octocat"])).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage).toHaveLength(0);
    expect(readCached(url, "abc")).toBeNull();
  });
});

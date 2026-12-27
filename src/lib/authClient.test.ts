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

describe("signOut", () => {
  beforeEach(() => {
    authMocks.signOut.mockReset();
    authMocks.signOut.mockResolvedValue(undefined);
    authMocks.setToken.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    queryClient.clear();
  });

  it("removes the persisted query cache and clears the in-memory client", async () => {
    queryClient.setQueryData(["github-profile", "octocat"], { login: "octocat" });
    localStorage.setItem(QUERY_CACHE_KEY, "cached-data");
    sessionStorage.setItem(QUERY_CACHE_KEY, "cached-data");

    await signOut();

    expect(authMocks.signOut).toHaveBeenCalledOnce();
    expect(authMocks.setToken).toHaveBeenCalledWith(null);
    expect(queryClient.getQueryData(["github-profile", "octocat"])).toBeUndefined();
    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
  });

  it("clears local authentication and cached data even if server sign-out fails", async () => {
    queryClient.setQueryData(["github-profile", "octocat"], { login: "octocat" });
    localStorage.setItem(QUERY_CACHE_KEY, "cached-data");
    sessionStorage.setItem(QUERY_CACHE_KEY, "cached-data");

    authMocks.signOut.mockRejectedValueOnce(new Error("server sign-out failed"));

    await expect(signOut()).rejects.toThrow("server sign-out failed");

    expect(authMocks.setToken).toHaveBeenCalledWith(null);
    expect(queryClient.getQueryData(["github-profile", "octocat"])).toBeUndefined();
    expect(localStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
    expect(sessionStorage.getItem(QUERY_CACHE_KEY)).toBeNull();
  });
});

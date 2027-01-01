import { useAuthStore } from "../stores/auth";
import { signOut } from "./authClient";
import { queryClient } from "./queryClient";
import { readCached, writeCached } from "./validatorCache";

vi.mock("better-auth/react", () => ({ createAuthClient: () => ({ signOut: async () => {} }) }));

describe("signOut", () => {
  it("forgets the token and everything loaded with it", async () => {
    const url = "https://api.github.com/users/octocat";
    useAuthStore.getState().setToken("abc");
    queryClient.setQueryData(["profile", "octocat", "auth"], { login: "octocat" });
    sessionStorage.setItem("gpa-query-cache", "{}");
    readCached(url, "abc");
    writeCached(url, "abc", new Response(null, { headers: { etag: '"1"' } }), { login: "octocat" });
    expect(readCached(url, "abc")).not.toBeNull();

    await signOut();

    expect(useAuthStore.getState().token).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(readCached(url, "abc")).toBeNull();
    expect(sessionStorage).toHaveLength(0);
  });
});

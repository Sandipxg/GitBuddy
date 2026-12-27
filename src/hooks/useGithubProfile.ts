import { useQuery } from "@tanstack/react-query";
import { fetchProfile, normalizeUsername } from "../lib/github";
import { useRateLimit } from "../stores/settings";
import { useGithubToken } from "../stores/auth";

export function profileQueryKey(username: string, authed: boolean) {
  return ["profile", username.toLowerCase(), authed ? "auth" : "anon"] as const;
}

/** Loads a user plus all their public repositories (cached, deduplicated). */
export function useGithubProfile(username: string | null | undefined) {
  const token = useGithubToken();
  const setRateLimit = useRateLimit((s) => s.setRateLimit);
  const login = normalizeUsername(username) ?? username?.trim() ?? "";

  return useQuery({
    queryKey: profileQueryKey(login, !!token),
    queryFn: ({ signal }) => fetchProfile(login, { signal, token, onRateLimit: setRateLimit }),
    enabled: login.length > 0,
    meta: { persist: !token },
  });
}

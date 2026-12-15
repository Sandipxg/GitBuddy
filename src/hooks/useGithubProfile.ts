import { useQuery } from "@tanstack/react-query";
import { fetchProfile, normalizeUsername } from "../lib/github";
import { useRateLimit, useSettings } from "../stores/settings";

export function profileQueryKey(username: string, authed: boolean) {
  return ["profile", username.toLowerCase(), authed ? "auth" : "anon"] as const;
}

/** Loads a user plus all their public repositories (cached, deduplicated). */
export function useGithubProfile(username: string | null | undefined) {
  const token = useSettings((s) => s.token);
  const setRateLimit = useRateLimit((s) => s.setRateLimit);
  const login = normalizeUsername(username) ?? username?.trim() ?? "";

  return useQuery({
    queryKey: profileQueryKey(login, !!token),
    queryFn: ({ signal }) => fetchProfile(login, { signal, token, onRateLimit: setRateLimit }),
    enabled: login.length > 0,
  });
}

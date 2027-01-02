import { queryOptions, useQuery } from "@tanstack/react-query";
import { fetchEvents, fetchProfile, normalizeUsername } from "../lib/github";
import { useRateLimit } from "../stores/settings";
import { useGithubToken } from "../stores/auth";

export function profileQueryKey(username: string, authed: boolean) {
  return ["profile", username.toLowerCase(), authed ? "auth" : "anon"] as const;
}

function useProfileQuery() {
  const token = useGithubToken();
  const setRateLimit = useRateLimit((s) => s.setRateLimit);

  return (username: string | null | undefined) => {
    const login = normalizeUsername(username) ?? username?.trim() ?? "";
    return queryOptions({
      queryKey: profileQueryKey(login, !!token),
      queryFn: ({ signal }) => fetchProfile(login, { signal, token, onRateLimit: setRateLimit }),
      enabled: login.length > 0,
      meta: { persist: !token },
    });
  };
}

/** Loads a user plus all their public repositories (cached, deduplicated). */
export function useGithubProfile(username: string | null | undefined) {
  return useQuery(useProfileQuery()(username));
}

/** Loads a user's recent public events (1 request, cached like profiles). */
export function useGithubEvents(username: string | null | undefined) {
  const token = useGithubToken();
  const setRateLimit = useRateLimit((s) => s.setRateLimit);
  const login = normalizeUsername(username) ?? username?.trim() ?? "";

  return useQuery({
    queryKey: ["events", login.toLowerCase(), token ? "auth" : "anon"] as const,
    queryFn: ({ signal }) => fetchEvents(login, { signal, token, onRateLimit: setRateLimit }),
    enabled: login.length > 0,
    meta: { persist: !token },
  });
}

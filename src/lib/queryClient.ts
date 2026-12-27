import { QueryClient, type Query } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { GitHubApiError } from "./github";

const NO_RETRY_KINDS = new Set(["not_found", "rate_limited", "unauthorized", "invalid"]);

export const PROFILE_STALE_TIME = 10 * 60 * 1000; // 10 minutes
export const CACHE_MAX_AGE = 60 * 60 * 1000; // 1 hour
export const QUERY_CACHE_KEY = "gpa-query-cache";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: PROFILE_STALE_TIME,
      gcTime: CACHE_MAX_AGE,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) =>
        !(error instanceof GitHubApiError && NO_RETRY_KINDS.has(error.kind)) && failureCount < 2,
    },
  },
});

/** Profiles are cached in localStorage so data survives tab close and is
 *  available when the app reopens offline. The SW caches the app shell;
 *  this persister caches the fetched API data (GitHub profiles, repos, etc.).
 */
export const queryPersister =
  typeof window !== "undefined"
    ? createSyncStoragePersister({ storage: window.localStorage, key: QUERY_CACHE_KEY })
    : undefined;

/** Persist only successful queries that have not opted out (e.g. tokens or authenticated requests). */
export function shouldPersistQuery(query: Query): boolean {
  return query.state.status === "success" && query.meta?.persist !== false;
}

/** Clear report data held by TanStack Query and remove it from persistent storage. */
export async function clearPersistedQueryCache() {
  queryClient.clear();

  try {
    localStorage.removeItem(QUERY_CACHE_KEY);
  } catch {
    /* storage unavailable */
  }

  try {
    sessionStorage.removeItem(QUERY_CACHE_KEY);
  } catch {
    /* storage unavailable */
  }

  if (typeof caches !== "undefined") {
    try {
      await caches.delete("github-api-cache");
    } catch {
      /* Cache Storage unavailable */
    }
  }
}

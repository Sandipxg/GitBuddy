import { QueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { removeOldestQuery } from "@tanstack/react-query-persist-client";
import { GitHubApiError } from "./github";

const NO_RETRY_KINDS = new Set(["not_found", "rate_limited", "unauthorized", "invalid"]);

export const PROFILE_STALE_TIME = 10 * 60 * 1000; // 10 minutes
export const CACHE_MAX_AGE = 60 * 60 * 1000; // 1 hour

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

/** Profiles are cached in sessionStorage so reloads and back-navigation don't spend rate limit. */
export const queryPersister =
  typeof window !== "undefined"
    ? createSyncStoragePersister({ storage: window.sessionStorage, key: "gpa-query-cache", retry: removeOldestQuery })
    : undefined;

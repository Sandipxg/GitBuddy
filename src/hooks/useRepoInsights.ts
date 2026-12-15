import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchContributions, fetchRepoInsights, searchIssues, searchRepositories } from "../lib/github";
import type { DiscoverSort } from "../lib/repoBuddy";
import { issueSortParams, type IssueSort } from "../lib/issueFilters";
import { useRateLimit, useSettings } from "../stores/settings";

/** Loads a repository and the activity data Repo Buddy needs (cached like profiles). */
export function useRepoInsights(owner: string | null, repo: string | null) {
  const token = useSettings((s) => s.token);
  const setRateLimit = useRateLimit((s) => s.setRateLimit);
  return useQuery({
    queryKey: ["repo", `${owner}/${repo}`.toLowerCase(), token ? "auth" : "anon"],
    queryFn: ({ signal }) => fetchRepoInsights(owner!, repo!, { signal, token, onRateLimit: setRateLimit }),
    enabled: !!owner && !!repo,
  });
}

/** Repository search for discovery. `query` null disables the request. */
export function useRepoSearch(query: string | null, sort: DiscoverSort) {
  const token = useSettings((s) => s.token);
  return useQuery({
    queryKey: ["discover", query, sort, token ? "auth" : "anon"],
    queryFn: ({ signal }) => searchRepositories(query!, sort, { signal, token }),
    enabled: !!query,
    placeholderData: keepPreviousData,
  });
}

/** Open-issue search (programs & organizations). `query` null disables the request. */
export function useIssueSearch(query: string | null, sort: IssueSort = "created") {
  const token = useSettings((s) => s.token);
  return useQuery({
    queryKey: ["issues", query, sort, token ? "auth" : "anon"],
    queryFn: ({ signal }) => searchIssues(query!, { signal, token }, issueSortParams(sort)),
    enabled: !!query,
    placeholderData: keepPreviousData,
  });
}

/** Merged pull requests a user made to other people's repositories. */
export function useContributions(username: string | null) {
  const token = useSettings((s) => s.token);
  return useQuery({
    queryKey: ["contributions", username?.toLowerCase(), token ? "auth" : "anon"],
    queryFn: ({ signal }) => fetchContributions(username!, { signal, token }),
    enabled: !!username,
  });
}

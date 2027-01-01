import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../stores/auth";
import { useRateLimit } from "../stores/settings";
import { useDocumentTitle } from "./useDocumentTitle";
import { profileQueryKey, useGithubEvents, useGithubProfile } from "./useGithubProfile";
import {
  infiniteIssueSearchQueryKey,
  useCollaboration,
  useContributions,
  useInfiniteIssueSearch,
  useIssueSearch,
  useRepoInsights,
  useRepoSearch,
} from "./useRepoInsights";

vi.mock("../lib/github", async () => {
  const actual = await vi.importActual<typeof import("../lib/github")>("../lib/github");
  return {
    ...actual,
    fetchProfile: vi.fn(async () => ({ user: { login: "octocat" } })),
    fetchEvents: vi.fn(async () => []),
    fetchRepoInsights: vi.fn(async () => ({ repo: { name: "hello" } })),
    searchRepositories: vi.fn(async (query: string) => ({ items: [{ full_name: query }], total: 1 })),
    searchIssues: vi.fn(async () => ({ items: [], total: 0 })),
    fetchContributions: vi.fn(async () => ({ items: [] })),
    fetchCollaboration: vi.fn(async () => ({ items: [] })),
  };
});

import {
  fetchCollaboration,
  fetchContributions,
  fetchEvents,
  fetchProfile,
  fetchRepoInsights,
  searchIssues,
  searchRepositories,
} from "../lib/github";

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
  };
}

beforeEach(() => {
  useAuthStore.setState({ token: null, devBypass: false });
  vi.clearAllMocks();
});

afterEach(() => {
  useAuthStore.setState({ token: null, devBypass: false });
});

describe("profileQueryKey", () => {
  it("lower-cases the username and separates signed-in and anonymous caches", () => {
    expect(profileQueryKey("OctoCat", false)).toEqual(["profile", "octocat", "anon"]);
    expect(profileQueryKey("OctoCat", true)).toEqual(["profile", "octocat", "auth"]);
  });
});

describe("GitHub query hooks", () => {
  it("does not fetch a profile until the username is usable, then fetches once", async () => {
    const { rerender } = renderHook(({ username }) => useGithubProfile(username), {
      wrapper: wrapper(),
      initialProps: { username: "" },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchProfile).not.toHaveBeenCalled();
    rerender({ username: "https://github.com/OctoCat" });
    await waitFor(() => expect(fetchProfile).toHaveBeenCalledTimes(1));
    expect(fetchProfile).toHaveBeenCalledWith("OctoCat", expect.objectContaining({ token: "" }));
  });

  it("passes the token and rate-limit callback through to the fetcher", async () => {
    useAuthStore.setState({ token: "secret-token", devBypass: false });
    useRateLimit.setState({ rateLimit: null });
    renderHook(() => useGithubProfile("octocat"), { wrapper: wrapper() });
    await waitFor(() => expect(fetchProfile).toHaveBeenCalledTimes(1));
    expect(fetchProfile).toHaveBeenCalledWith(
      "octocat",
      expect.objectContaining({ token: "secret-token" }),
    );
    const onRateLimit = vi.mocked(fetchProfile).mock.calls[0][1]?.onRateLimit;
    expect(onRateLimit).toBe(useRateLimit.getState().setRateLimit);
    onRateLimit?.({ limit: 60, remaining: 1, resetAt: 0 });
    expect(useRateLimit.getState().rateLimit?.remaining).toBe(1);
  });

  it("gates events, repo insights, search, contributions, and collaboration on empty input", async () => {
    renderHook(() => useGithubEvents(""), { wrapper: wrapper() });
    renderHook(() => useRepoInsights(null, "hello"), { wrapper: wrapper() });
    renderHook(() => useRepoInsights("octocat", null), { wrapper: wrapper() });
    renderHook(() => useRepoSearch(null, "stars"), { wrapper: wrapper() });
    renderHook(() => useIssueSearch(null), { wrapper: wrapper() });
    renderHook(() => useContributions(null), { wrapper: wrapper() });
    renderHook(() => useCollaboration(null), { wrapper: wrapper() });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchEvents).not.toHaveBeenCalled();
    expect(fetchRepoInsights).not.toHaveBeenCalled();
    expect(searchRepositories).not.toHaveBeenCalled();
    expect(searchIssues).not.toHaveBeenCalled();
    expect(fetchContributions).not.toHaveBeenCalled();
    expect(fetchCollaboration).not.toHaveBeenCalled();

    useAuthStore.setState({ token: "secret-token", devBypass: false });
    renderHook(() => useGithubEvents("octocat"), { wrapper: wrapper() });
    renderHook(() => useRepoInsights("octocat", "hello"), { wrapper: wrapper() });
    renderHook(() => useRepoSearch("react", "stars"), { wrapper: wrapper() });
    renderHook(() => useIssueSearch("is:issue label:bug"), { wrapper: wrapper() });
    renderHook(() => useContributions("octocat"), { wrapper: wrapper() });
    renderHook(() => useCollaboration("octocat"), { wrapper: wrapper() });
    await waitFor(() => expect(fetchEvents).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(fetchRepoInsights).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(searchRepositories).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(searchIssues).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(fetchContributions).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(fetchCollaboration).toHaveBeenCalledTimes(1));
    expect(searchRepositories).toHaveBeenCalledWith("react", "stars", expect.objectContaining({ token: "secret-token" }));
    expect(searchIssues).toHaveBeenCalledWith(
      "is:issue label:bug",
      expect.objectContaining({ token: "secret-token" }),
      expect.anything(),
    );
  });

  it("keeps previous search results while a new query loads", async () => {
    const { result, rerender } = renderHook(({ query }) => useRepoSearch(query, "stars"), {
      wrapper: wrapper(),
      initialProps: { query: "react" as string | null },
    });
    await waitFor(() => expect(result.current.data?.items[0]?.full_name).toBe("react"));
    vi.mocked(searchRepositories).mockImplementationOnce(() => new Promise(() => undefined));
    rerender({ query: "vue" });
    expect(result.current.data?.items[0]?.full_name).toBe("react");
    expect(result.current.isPlaceholderData).toBe(true);
  });

  it("uses a separate cache key and paginates issues on demand in useInfiniteIssueSearch", async () => {
    const pageItems = (start: number, count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: start + i,
        number: start + i,
        title: `Issue ${start + i}`,
        html_url: `https://github.com/acme/repo/issues/${start + i}`,
        repo: "acme/repo",
        labels: [],
        comments: 0,
        created_at: "2026-01-01T00:00:00Z",
      }));

    expect(infiniteIssueSearchQueryKey("q", "created", false)).toEqual(["issues-infinite", "q", "created", "anon"]);
    expect(infiniteIssueSearchQueryKey("q", "created", true)).toEqual(["issues-infinite", "q", "created", "auth"]);

    renderHook(() => useInfiniteIssueSearch(null), { wrapper: wrapper() });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(searchIssues).not.toHaveBeenCalled();

    useAuthStore.setState({ token: "tok", devBypass: false });
    vi.mocked(searchIssues)
      .mockResolvedValueOnce({ total: 45, items: pageItems(1, 30) })
      .mockResolvedValueOnce({ total: 45, items: pageItems(31, 15) });

    const { result } = renderHook(() => useInfiniteIssueSearch("label:gssoc", "updated"), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(true);
    expect(searchIssues).toHaveBeenLastCalledWith(
      "label:gssoc",
      expect.objectContaining({ token: "tok" }),
      { sort: "updated", order: "desc", page: 1 },
    );

    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(result.current.hasNextPage).toBe(false);
    expect(searchIssues).toHaveBeenLastCalledWith(
      "label:gssoc",
      expect.objectContaining({ token: "tok" }),
      { sort: "updated", order: "desc", page: 2 },
    );
  });
});

describe("useDocumentTitle", () => {
  it("sets a titled tab and falls back when the title is missing", () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), {
      initialProps: { title: "Octocat" as string | null | undefined },
    });
    expect(document.title).toBe("Octocat · GitBuddy");
    rerender({ title: null });
    expect(document.title).toBe("GitBuddy: GitHub profiles, beginner-friendly repos and good first issues");
    rerender({ title: undefined });
    expect(document.title).toBe("GitBuddy: GitHub profiles, beginner-friendly repos and good first issues");
  });
});

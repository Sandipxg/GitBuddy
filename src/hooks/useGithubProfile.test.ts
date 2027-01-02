import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shouldPersistQuery } from "../lib/queryClient";
import { useAuthStore } from "../stores/auth";
import { useGithubProfile } from "./useGithubProfile";

const githubMocks = vi.hoisted(() => ({
  fetchProfile: vi.fn(),
}));

vi.mock("../lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/github")>();
  return {
    ...actual,
    fetchProfile: githubMocks.fetchProfile,
  };
});

function createWrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

describe("useGithubProfile persistence metadata", () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null, devBypass: false });
    githubMocks.fetchProfile.mockReset().mockResolvedValue({
      user: { login: "octocat" },
      repos: [],
      reposTruncated: false,
    });
  });

  afterEach(() => {
    useAuthStore.setState({ token: null, devBypass: false });
  });

  it("allows persisting unauthenticated public profile queries", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useGithubProfile("octocat"), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const query = client.getQueryCache().find({ queryKey: ["profile", "octocat", "anon"] });
    expect(query).toBeDefined();
    expect(shouldPersistQuery(query!)).toBe(true);
  });

  it("excludes authenticated profile queries from localStorage persistence", async () => {
    useAuthStore.setState({ token: "gho_secret_token", devBypass: false });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useGithubProfile("octocat"), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const query = client.getQueryCache().find({ queryKey: ["profile", "octocat", "auth"] });
    expect(query).toBeDefined();
    expect(shouldPersistQuery(query!)).toBe(false);
  });
});

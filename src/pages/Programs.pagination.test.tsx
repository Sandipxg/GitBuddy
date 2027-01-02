import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GitHubApiError } from "../lib/github";
import type { DiscoverIssue, DiscoverIssueResult } from "../lib/types";
import { useAuthStore } from "../stores/auth";
import Programs from "./Programs";

vi.mock("../lib/github", async () => {
  const actual = await vi.importActual<typeof import("../lib/github")>("../lib/github");
  return {
    ...actual,
    searchIssues: vi.fn(),
    searchRepositories: vi.fn(async () => ({ total: 0, items: [] })),
  };
});

import { searchIssues } from "../lib/github";

function makeIssue(id: number, overrides: Partial<DiscoverIssue> = {}): DiscoverIssue {
  return {
    id,
    number: id,
    title: `Issue title ${id}`,
    html_url: `https://github.com/acme/starter/issues/${id}`,
    repo: "acme/starter",
    labels: ["gssoc", "good first issue"],
    comments: 0,
    created_at: "2026-12-20T00:00:00Z",
    ...overrides,
  };
}

function makePage(start: number, count: number, total: number): DiscoverIssueResult {
  return {
    total,
    items: Array.from({ length: count }, (_, i) => makeIssue(start + i)),
  };
}

function createTestClient() {
  const NO_RETRY = new Set(["not_found", "rate_limited", "unauthorized", "invalid"]);
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10 * 60 * 1000,
        gcTime: 60 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          !(error instanceof GitHubApiError && NO_RETRY.has(error.kind)) && failureCount < 2,
      },
    },
  });
}

function renderPrograms(props: { id: string | null; org: string | null } = { id: "gssoc", org: null }, client = createTestClient()) {
  const view = render(
    <QueryClientProvider client={client}>
      <Programs id={props.id} org={props.org} />
    </QueryClientProvider>,
  );
  return { ...view, client };
}

function issueItems() {
  const section = screen.getByRole("region", { name: "Open beginner issues" });
  return within(section).queryAllByRole("listitem");
}

beforeEach(() => {
  useAuthStore.setState({ token: "mock-token", devBypass: false });
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Programs beginner issues pagination", () => {
  it("loads page 1, appends page 2 and page 3, deduplicates issues, and hides Load more on the final page", async () => {
    const user = userEvent.setup();
    vi.mocked(searchIssues).mockImplementation(async (_q, _opts, params) => {
      const page = params?.page ?? 1;
      if (page === 1) return makePage(1, 30, 65);
      if (page === 2) {
        // Include issue id 30 again to simulate a shifting search result between pages.
        return { total: 65, items: [makeIssue(30), ...makePage(31, 29, 65).items] };
      }
      return makePage(60, 6, 65);
    });

    renderPrograms();
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.getByText(/65 match/)).toBeInTheDocument();
    expect(screen.getByText(/showing 30/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show 20 more/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(issueItems()).toHaveLength(59));
    expect(screen.getByText("Issue title 1")).toBeInTheDocument();
    expect(screen.getByText("Issue title 59")).toBeInTheDocument();
    expect(screen.getAllByText("Issue title 30")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(issueItems()).toHaveLength(65));
    expect(screen.queryByRole("button", { name: /Load more/i })).not.toBeInTheDocument();
  });

  it("shows Loading more… and prevents duplicate requests from rapid clicks while keeping loaded issues visible", async () => {
    const user = userEvent.setup();
    let resolvePage2!: (value: DiscoverIssueResult) => void;
    vi.mocked(searchIssues).mockImplementation(async (_q, _opts, params) => {
      if ((params?.page ?? 1) === 1) return makePage(1, 30, 60);
      return new Promise<DiscoverIssueResult>((resolve) => {
        resolvePage2 = resolve;
      });
    });

    renderPrograms();
    await waitFor(() => expect(issueItems()).toHaveLength(30));

    const loadMore = screen.getByRole("button", { name: "Load more" });
    await user.click(loadMore);
    await user.click(loadMore);

    expect(screen.getByRole("button", { name: "Loading more…" })).toBeDisabled();
    expect(issueItems()).toHaveLength(30);
    expect(vi.mocked(searchIssues)).toHaveBeenCalledTimes(2);

    resolvePage2(makePage(31, 30, 60));
    await waitFor(() => expect(issueItems()).toHaveLength(60));
    expect(screen.queryByRole("button", { name: /Load more/i })).not.toBeInTheDocument();
  });

  it("resets pagination on difficulty, sort, age, comments and linked-PR changes, including switching back", async () => {
    const user = userEvent.setup();
    vi.mocked(searchIssues).mockImplementation(async (q, _opts, params) => {
      const page = params?.page ?? 1;
      const offset = (page - 1) * 30;
      if (q.includes("-linked:pr")) return makePage(500 + offset, 30, 90);
      if (q.includes("comments:0")) return makePage(300 + offset, 30, 90);
      if (q.includes("created:>=")) return makePage(400 + offset, 30, 90);
      if (q.includes("difficulty: easy")) return makePage(200 + offset, 30, 90);
      if (params?.sort === "updated") return makePage(600 + offset, 30, 90);
      return makePage(1 + offset, 30, 90);
    });

    renderPrograms({ id: "gssoc", org: null });
    await waitFor(() => expect(issueItems()).toHaveLength(30));

    // Change difficulty -> resets to page 1, and returning to "any" shows only page 1 (not 60 cached items).
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(issueItems()).toHaveLength(60));
    await user.selectOptions(screen.getByLabelText("Difficulty"), "easy");
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.getByText("Issue title 200")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Difficulty"), "any");
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.getByText("Issue title 1")).toBeInTheDocument();
    expect(screen.queryByText("Issue title 31")).not.toBeInTheDocument();

    const checkReset = async (action: () => Promise<void>, expectedTitle: string) => {
      await user.click(screen.getByRole("button", { name: "Load more" }));
      await waitFor(() => expect(issueItems()).toHaveLength(60));
      await action();
      expect(await screen.findByText(expectedTitle)).toBeInTheDocument();
      expect(issueItems()).toHaveLength(30);
    };

    await checkReset(() => user.selectOptions(screen.getByLabelText("Sort"), "updated"), "Issue title 600");
    await checkReset(() => user.selectOptions(screen.getByLabelText("Opened"), "30"), "Issue title 400");
    await checkReset(() => user.selectOptions(screen.getByLabelText("Comments"), "0"), "Issue title 300");
    await checkReset(() => user.click(screen.getByLabelText("No linked PR yet")), "Issue title 500");
  }, 15_000);

  it("resets pagination on presets, Reset button, and program/org scope switches", async () => {
    const user = userEvent.setup();
    vi.mocked(searchIssues).mockImplementation(async (q, _opts, params) => {
      const page = params?.page ?? 1;
      const offset = (page - 1) * 30;
      if (q.includes("created:>=") && q.includes("-linked:pr")) return makePage(800 + offset, 30, 90);
      if (q.includes("org:kubernetes")) return makePage(700 + offset, 30, 90);
      return makePage(1 + offset, 30, 90);
    });

    const { rerender, client } = renderPrograms({ id: "gssoc", org: null });
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(issueItems()).toHaveLength(60));

    await user.click(screen.getByRole("button", { name: /Fresh, unclaimed & easy/i }));
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.getByText("Issue title 800")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(issueItems()).toHaveLength(60));
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.getByText("Issue title 1")).toBeInTheDocument();
    expect(screen.queryByText("Issue title 31")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(issueItems()).toHaveLength(60));
    rerender(
      <QueryClientProvider client={client}>
        <Programs id={null} org="kubernetes" />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.getByText("Issue title 700")).toBeInTheDocument();
  }, 15_000);

  it("hides Load more for empty or exact-page results and keeps existing empty/initial error states", async () => {
    vi.mocked(searchIssues).mockResolvedValueOnce(makePage(1, 30, 30));
    const { unmount } = renderPrograms();
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    expect(screen.queryByRole("button", { name: /Load more/i })).not.toBeInTheDocument();
    unmount();

    vi.mocked(searchIssues).mockResolvedValueOnce({ total: 0, items: [] });
    const emptyView = renderPrograms();
    expect(await screen.findByText(/No open, unassigned issues/i)).toBeInTheDocument();
    emptyView.unmount();

    vi.mocked(searchIssues).mockRejectedValueOnce(
      new GitHubApiError("rate_limited", "GitHub's search rate limit was reached.", 429, { limit: 0, remaining: 0, resetAt: Date.now() + 60_000 }, "search"),
    );
    renderPrograms();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/search rate limit/i);
  });

  it("re-enables Try again after a short rate-limit cooldown expires", async () => {
    const user = userEvent.setup();
    vi.mocked(searchIssues)
      .mockResolvedValueOnce(makePage(1, 30, 90))
      .mockImplementationOnce(() =>
        Promise.reject(
          new GitHubApiError(
            "rate_limited",
            "GitHub's search rate limit was reached.",
            429,
            { limit: 0, remaining: 0, resetAt: Date.now() + 800 },
            "search",
          ),
        ),
      )
      .mockResolvedValueOnce(makePage(31, 30, 90));

    renderPrograms();
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    await user.click(screen.getByRole("button", { name: "Load more" }));
    const alert = await screen.findByRole("alert");
    const retry = within(alert).getByRole("button", { name: "Try again" });
    expect(retry).toBeDisabled();

    await waitFor(() => expect(retry).toBeEnabled(), { timeout: 2500 });
    await user.click(retry);
    await waitFor(() => expect(issueItems()).toHaveLength(60));
  });

  it("ignores in-flight next-page responses when filters change", async () => {
    const user = userEvent.setup();
    let rejectOrResolveOldPage2!: (value: DiscoverIssueResult) => void;
    vi.mocked(searchIssues).mockImplementation(async (q, _opts, params) => {
      const page = params?.page ?? 1;
      if (q.includes("difficulty: hard")) return makePage(900, 30, 30);
      if (page === 1) return makePage(1, 30, 90);
      return new Promise<DiscoverIssueResult>((resolve) => {
        rejectOrResolveOldPage2 = resolve;
      });
    });

    renderPrograms();
    await waitFor(() => expect(issueItems()).toHaveLength(30));
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await user.selectOptions(screen.getByLabelText("Difficulty"), "hard");
    await waitFor(() => expect(screen.getByText("Issue title 900")).toBeInTheDocument());

    // Old page 2 resolves after filter changed; must not pollute the new filter's list.
    await act(async () => {
      rejectOrResolveOldPage2(makePage(31, 30, 90));
    });
    expect(issueItems()).toHaveLength(30);
    expect(screen.queryByText("Issue title 31")).not.toBeInTheDocument();
  });

  it("preserves loaded issues, avoids automatic retry, and shows rate-limit cooldown on primary, secondary and 429 errors", async () => {
    const user = userEvent.setup();
    const cases: { name: string; err: () => GitHubApiError; expectedText: RegExp; hasCooldown: boolean }[] = [
      {
        name: "primary search rate limit",
        err: () =>
          new GitHubApiError(
            "rate_limited",
            "GitHub's search rate limit was reached.",
            403,
            { limit: 30, remaining: 0, resetAt: Date.now() + 120_000 },
            "search",
          ),
        expectedText: /search rate limit was reached.*2 minutes/i,
        hasCooldown: true,
      },
      {
        name: "secondary rate limit",
        err: () =>
          new GitHubApiError(
            "rate_limited",
            "GitHub is slowing down rapid searches. Wait a minute and try again.",
            403,
            null,
            "search",
          ),
        expectedText: /slowing down rapid searches.*Wait a minute/i,
        hasCooldown: false,
      },
      {
        name: "HTTP 429 with Retry-After",
        err: () =>
          new GitHubApiError(
            "rate_limited",
            "GitHub's search rate limit was reached.",
            429,
            { limit: 0, remaining: 0, resetAt: Date.now() + 60_000 },
            "search",
          ),
        expectedText: /search rate limit was reached.*1 minute/i,
        hasCooldown: true,
      },
    ];

    for (const tc of cases) {
      vi.clearAllMocks();
      vi.mocked(searchIssues)
        .mockResolvedValueOnce(makePage(1, 30, 90))
        .mockRejectedValueOnce(tc.err());

      const { unmount } = renderPrograms();
      await waitFor(() => expect(issueItems()).toHaveLength(30));

      await user.click(screen.getByRole("button", { name: "Load more" }));
      const alert = await screen.findByRole("alert");
      expect(alert, tc.name).toHaveTextContent(tc.expectedText);
      expect(within(alert).queryByText(/Limit resets/i), tc.name).not.toBeInTheDocument();
      expect(issueItems(), tc.name).toHaveLength(30);
      expect(vi.mocked(searchIssues), tc.name).toHaveBeenCalledTimes(2);
      const retry = within(alert).getByRole("button", { name: "Try again" });
      if (tc.hasCooldown) expect(retry, tc.name).toBeDisabled();
      else expect(retry, tc.name).toBeEnabled();
      unmount();
    }
  });

  it("hides Load more and notes GitHub's 1,000-result cap after page 34", async () => {
    const client = createTestClient();
    const pages = Array.from({ length: 33 }, (_, i) => makePage(i * 30 + 1, 30, 2500));
    pages.push(makePage(991, 10, 2500));
    // Drive real pagination on page 34 directly via cached pages 1..33 + clicking Load more for page 34.
    const scopeQuery = (await import("../lib/programs")).programIssueQuery(
      (await import("../lib/programs")).findProgram("gssoc")!.issueScope,
      Date.now(),
    );
    client.setQueryData(["issues-infinite", scopeQuery, "created", "auth"], {
      pages: pages.slice(0, 33),
      pageParams: Array.from({ length: 33 }, (_, i) => i + 1),
    });
    vi.mocked(searchIssues).mockResolvedValueOnce(pages[33]);

    const user = userEvent.setup();
    renderPrograms({ id: "gssoc", org: null }, client);
    await waitFor(() => expect(screen.getByRole("button", { name: "Load more" })).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /Load more/i })).not.toBeInTheDocument());
    expect(screen.getByText(/up to 1,000 results/i)).toBeInTheDocument();
  }, 15_000);
});

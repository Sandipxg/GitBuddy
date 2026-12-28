import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fetchCollaboration, GitHubApiError } from "../lib/github";
import type { CollaborationData } from "../lib/types";
import CollaborationPanel from "./CollaborationPanel";

vi.mock("../lib/github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/github")>()),
  fetchCollaboration: vi.fn(),
}));

const EMPTY = { total: 0, open: 0, done: 0, items: [] };
const data = (overrides: Partial<CollaborationData> = {}): CollaborationData => ({
  login: "octocat",
  pulls: EMPTY,
  issues: EMPTY,
  reviewed: 0,
  incomplete: false,
  fetchedAt: 0,
  ...overrides,
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CollaborationPanel username="octocat" />
    </QueryClientProvider>,
  );

describe("CollaborationPanel", () => {
  beforeEach(() => vi.mocked(fetchCollaboration).mockReset());

  it("shows totals and rates, and says when details come from a sample", async () => {
    vi.mocked(fetchCollaboration).mockResolvedValue(
      data({
        pulls: {
          total: 1200,
          open: 200,
          done: 750,
          items: [{ repo: "acme/proj", created_at: "2026-01-01T00:00:00Z", closed_at: "2026-01-03T00:00:00Z", outcome: "done" }],
        },
        reviewed: 34,
      }),
    );
    show();
    expect(await screen.findByText("1,200 opened")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("2 days")).toBeInTheDocument();
    expect(screen.getByText("34")).toBeInTheDocument();
    expect(screen.getByText(/times and projects use the latest 1 pull requests/i)).toBeInTheDocument();
  });

  it("has an empty state", async () => {
    vi.mocked(fetchCollaboration).mockResolvedValue(data());
    show();
    expect(await screen.findByText(/no public pull requests/i)).toBeInTheDocument();
  });

  it("warns about incomplete results instead of claiming there is no work", async () => {
    vi.mocked(fetchCollaboration).mockResolvedValue(data({ incomplete: true, reviewed: null }));
    show();
    expect(await screen.findByText(/search timed out/i)).toBeInTheDocument();
    expect(screen.queryByText(/no public pull requests/i)).not.toBeInTheDocument();
  });

  it("recovers from a rate limit with Retry", async () => {
    vi.mocked(fetchCollaboration)
      .mockRejectedValueOnce(new GitHubApiError("rate_limited", "Slow down.", 403))
      .mockResolvedValueOnce(data());
    show();
    expect(await screen.findByText("Slow down.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/no public pull requests/i)).toBeInTheDocument();
  });
});

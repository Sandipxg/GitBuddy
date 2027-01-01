import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { infiniteIssueSearchQueryKey, useInfiniteIssueSearch, useRepoSearch } from "../hooks/useRepoInsights";
import { GitHubApiError } from "../lib/github";
import { PROGRAMS } from "../lib/programs";
import { navigate, useRoute } from "../lib/router";
import type { DiscoverIssue, DiscoverRepo } from "../lib/types";
import Programs from "./Programs";

vi.mock("../hooks/useRepoInsights", async () => {
  const actual = await vi.importActual<typeof import("../hooks/useRepoInsights")>("../hooks/useRepoInsights");
  return {
    ...actual,
    useInfiniteIssueSearch: vi.fn(),
    useRepoSearch: vi.fn(),
  };
});

type IssueSearch = ReturnType<typeof useInfiniteIssueSearch>;
type RepoSearch = ReturnType<typeof useRepoSearch>;

const refetchIssues = vi.fn();
const fetchNextIssues = vi.fn();
const refetchRepos = vi.fn();
const idleIssues = {
  data: undefined,
  error: null,
  isPending: false,
  isFetching: false,
  isFetchingNextPage: false,
  isFetchNextPageError: false,
  hasNextPage: false,
};
const idleRepos = { data: undefined, error: null, isPending: false, isFetching: false };
const mockIssues = (state: { data?: { total: number; items: DiscoverIssue[] }; [key: string]: unknown } = {}) => {
  const { data, ...rest } = state;
  return vi.mocked(useInfiniteIssueSearch).mockReturnValue({
    ...idleIssues,
    refetch: refetchIssues,
    fetchNextPage: fetchNextIssues,
    ...(data ? { data: { pages: [data], pageParams: [1] } } : {}),
    ...rest,
  } as unknown as IssueSearch);
};
const mockRepos = (state: object) =>
  vi.mocked(useRepoSearch).mockReturnValue({ ...idleRepos, refetch: refetchRepos, ...state } as unknown as RepoSearch);

const issue = (id: number, overrides: Partial<DiscoverIssue> = {}): DiscoverIssue => ({
  id,
  number: id,
  title: `Issue ${id}`,
  html_url: `https://github.com/acme/kit/issues/${id}`,
  repo: "acme/kit",
  labels: [],
  comments: 1,
  created_at: "2020-01-01T00:00:00Z",
  ...overrides,
});

const project: DiscoverRepo = {
  id: 1,
  full_name: "acme/kit",
  html_url: "https://github.com/acme/kit",
  description: "A starter kit",
  owner: { login: "acme", avatar_url: "https://example.com/acme.png" },
  language: "TypeScript",
  topics: [],
  stargazers_count: 10,
  forks_count: 2,
  open_issues_count: 3,
  pushed_at: "2026-12-01T00:00:00Z",
};

/** The page as the app renders it: `navigate` changes the props. */
function RoutedPrograms() {
  const route = useRoute();
  return route.name === "programs" ? <Programs id={route.id} org={route.org} /> : null;
}

const renderAt = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  navigate(path, { replace: true, scroll: false });
  return render(
    <QueryClientProvider client={client}>
      <RoutedPrograms />
    </QueryClientProvider>,
  );
};
const issuesPanel = () => screen.getByRole("region", { name: "Open beginner issues" });
const projectsPanel = () => screen.getByRole("region", { name: /^Projects/ });

describe("Programs", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubGlobal("scrollTo", vi.fn());
    mockIssues({ data: { total: 1, items: [issue(7)] } });
    mockRepos({ data: { total: 1, items: [project] } });
  });

  afterEach(() => {
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("lists every program and searches nothing until one is picked", () => {
    renderAt("/programs");
    const links = within(screen.getByRole("navigation", { name: "Programs" })).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(PROGRAMS.map((p) => `/programs/${p.id}`));
    expect(screen.getByText(/Pick a program above/)).toBeInTheDocument();
    expect(useInfiniteIssueSearch).not.toHaveBeenCalled();
    expect(useRepoSearch).not.toHaveBeenCalled();
  });

  it("shows a program's issues and projects when it's selected", async () => {
    renderAt("/programs");
    await userEvent.click(screen.getByRole("link", { name: /^GSSoC/ }));

    expect(window.location.pathname).toBe("/programs/gssoc");
    expect(screen.getByRole("heading", { name: "GirlScript Summer of Code" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^GSSoC/ })).toHaveAttribute("aria-current", "page");
    expect(within(issuesPanel()).getByRole("link", { name: "Issue 7" })).toHaveAttribute("href", "https://github.com/acme/kit/issues/7");
    expect(within(projectsPanel()).getByRole("link", { name: "acme/kit" })).toHaveAttribute("href", "https://github.com/acme/kit");
    expect(vi.mocked(useInfiniteIssueSearch).mock.lastCall?.[0]).toContain("gssoc");
  });

  it("says so when the program is unknown", () => {
    renderAt("/programs/nope");
    expect(screen.getByText('Unknown program "nope". Pick one below.')).toBeInTheDocument();
    expect(useInfiniteIssueSearch).not.toHaveBeenCalled();
  });

  it("shows all loaded issues and requests the next page on Load more", async () => {
    mockIssues({
      data: { total: 45, items: Array.from({ length: 12 }, (_, i) => issue(i + 1)) },
      hasNextPage: true,
    });
    renderAt("/programs/gssoc");
    const titles = () => within(issuesPanel()).getAllByRole("link", { name: /^Issue \d+$/ });
    expect(titles()).toHaveLength(12);
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(fetchNextIssues).toHaveBeenCalledTimes(1);
    expect(fetchNextIssues).toHaveBeenCalledWith({ cancelRefetch: false });
    expect(infiniteIssueSearchQueryKey("q", "created", false)).toEqual(["issues-infinite", "q", "created", "anon"]);
  });

  it("shows skeletons while loading", () => {
    mockIssues({ isPending: true, isFetching: true });
    mockRepos({ isPending: true });
    renderAt("/programs/gssoc");
    expect(issuesPanel().querySelectorAll(".skeleton")).toHaveLength(4);
    expect(projectsPanel().querySelectorAll(".skeleton")).toHaveLength(3);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows an error in each list and retries only that search", async () => {
    mockIssues({ error: new GitHubApiError("network", "Offline") });
    mockRepos({ error: new GitHubApiError("network", "Offline") });
    renderAt("/programs/gssoc");

    expect(within(issuesPanel()).getByRole("alert")).toHaveTextContent("Connection problem");
    await userEvent.click(within(issuesPanel()).getByRole("button", { name: "Try again" }));
    expect(refetchIssues).toHaveBeenCalledTimes(1);
    expect(refetchRepos).not.toHaveBeenCalled();

    await userEvent.click(within(projectsPanel()).getByRole("button", { name: "Try again" }));
    expect(refetchRepos).toHaveBeenCalledTimes(1);
    expect(refetchIssues).toHaveBeenCalledTimes(1);
  });

  it("shows the empty state of each list", () => {
    mockIssues({ data: { total: 0, items: [] } });
    mockRepos({ data: { total: 0, items: [] } });
    renderAt("/programs/gssoc");
    expect(within(issuesPanel()).getByText(/^No open, unassigned issues/)).toBeInTheDocument();
    expect(within(projectsPanel()).getByText(/^No active repositories/)).toBeInTheDocument();
  });

  describe("organization form", () => {
    const input = () => screen.getByRole("textbox", { name: "GitHub organization" });

    it.each(["@acme", "acme", "https://github.com/acme"])("opens the acme organization for %s", async (text) => {
      renderAt("/programs");
      await userEvent.type(input(), text);
      await userEvent.click(screen.getByRole("button", { name: "Browse" }));

      expect(window.location.pathname).toBe("/programs/org/acme");
      expect(screen.getByRole("heading", { name: "acme" })).toBeInTheDocument();
      expect(vi.mocked(useInfiniteIssueSearch).mock.lastCall?.[0]).toContain("org:acme");
      expect(vi.mocked(useRepoSearch).mock.lastCall?.[0]).toContain("org:acme");
    });

    it.each(["not a login", "-acme"])("doesn't navigate for %s", async (text) => {
      renderAt("/programs");
      await userEvent.type(input(), `${text}{Enter}`);
      expect(screen.getByRole("button", { name: "Browse" })).toBeDisabled();
      expect(window.location.pathname).toBe("/programs");
    });
  });
});

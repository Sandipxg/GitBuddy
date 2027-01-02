import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { LevelBar } from "../components/leaderboard/RankParts";
import { LEAGUE_LABELS, LEAGUES, TIER_NAMES, type RankedEntry } from "../lib/leaderboard";
import LeaderboardPage from "./Leaderboard";

vi.mock("../lib/authClient", () => ({
  authClient: { useSession: () => ({ data: { user: { login: "Octocat" } }, error: null }) },
  signInWithGithub: vi.fn(),
}));

const entry = (over: Partial<RankedEntry>) => ({
  login: "gaearon",
  displayLogin: "gaearon",
  name: "Dan Abramov",
  avatarUrl: "https://example.com/a.png",
  score: 69.66,
  league: "nova",
  level: 12,
  title: "Veteran",
  rank: 3,
  joinOrder: 7,
  contributions: 1300,
  currentStreak: 4,
  longestStreak: 9,
  prs: 1,
  commits: 1,
  reviews: 1,
  repos: 1,
  activeWeeks: 1,
  badges: [{ id: "on-fire", tier: 1, label: "On fire: 3 days", description: "", icon: "zap" }],
  ...over,
});

it("announces rounded level progress with its name and range", () => {
  render(<LevelBar entry={entry({}) as RankedEntry} />);
  const bar = screen.getByRole("progressbar", { name: "Level 12 progress" });
  expect(bar.getAttribute("aria-valuemin")).toBe("0");
  expect(bar.getAttribute("aria-valuemax")).toBe("100");
  // Level 12 spans 1210 to 1440 contributions. 1300 is 39.13% through it.
  expect(bar.getAttribute("aria-valuenow")).toBe("39");
});

describe("LeaderboardPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  function renderSearch(lookup: (user: string) => Response | Promise<Response>) {
    const top = Array.from({ length: 50 }, (_, index) =>
      entry({ login: `dev${index}`, displayLogin: `Dev${index}`, name: null, rank: index + 1 }),
    );
    top[2] = entry({});
    const mine = entry({ login: "octocat", displayLogin: "Octocat", name: null, rank: 61 });
    const fetchMock = vi.fn(async (url: string) => {
      const params = new URL(url, "https://gitbuddy.test").searchParams;
      const user = params.get("user");
      if (user && user !== "octocat") return lookup(user);
      return Response.json({ top, me: mine, total: 90 });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );
    return fetchMock;
  }

  it("filters names and handles locally, including the pinned row, and restores the board", async () => {
    const requests = renderSearch(() => Response.json({ me: null }));
    const search = await screen.findByRole("searchbox", { name: /Search leaderboard/ });
    fireEvent.change(search, { target: { value: " ABra " } });
    expect(screen.getByRole("link", { name: /^Rank 3: Dan/ })).toBeVisible();
    expect(screen.getAllByRole("link", { name: /^Rank / })).toHaveLength(1);
    fireEvent.change(search, { target: { value: "@OcTO" } });
    expect(screen.getByRole("link", { name: /^Rank 61 / })).toBeVisible();
    expect(screen.queryByRole("link", { name: /^Rank 3:/ })).toBeNull();
    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getAllByRole("link", { name: /^Rank / })).toHaveLength(51);
    expect(requests).toHaveBeenCalledTimes(1);
  });

  it("looks beyond the top 50 only on submit and preserves the viewer's rank card", async () => {
    const outside = entry({ login: "river", displayLogin: "River", name: null, rank: 72 });
    const requests = renderSearch(() => Response.json({ top: [entry({})], me: outside, total: 90 }));
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "@RiVer" } });
    expect(requests).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Find @river on the board" }));
    expect(await screen.findByRole("link", { name: /^Rank 72: River/ })).toHaveAttribute("href", "https://github.com/River");
    expect(requests.mock.calls[1][0]).toMatch(/^\/api\/leaderboard\?.*user=river/);
    expect(screen.getAllByRole("link", { name: /^Rank / })).toHaveLength(1);
    expect(screen.getByText("#61")).toBeVisible();
  });

  it("announces an unknown username and clears the message when the query changes", async () => {
    renderSearch(() => Response.json({ top: [], me: null, total: 90 }));
    const search = await screen.findByRole("searchbox");
    fireEvent.change(search, { target: { value: "absent" } });
    fireEvent.submit(screen.getByRole("search", { name: "Leaderboard" }));
    expect(await screen.findByText(/not on the board yet/)).toHaveAttribute("role", "status");
    expect(screen.queryByRole("link", { name: /^Rank / })).toBeNull();
    fireEvent.change(search, { target: { value: "gaearon" } });
    expect(screen.queryByText(/not on the board yet/)).toBeNull();
    expect(screen.getByRole("link", { name: /^Rank 3:/ })).toBeVisible();
  });

  it("distinguishes a failed request from a missing user and respects the league on retry", async () => {
    window.history.replaceState(null, "", "/leaderboard?league=nova");
    let attempts = 0;
    renderSearch((login) => ++attempts === 1
      ? new Response(null, { status: 500 })
      : Response.json({ me: entry({ login, league: "spark", rank: 79 }) }));
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "river" } });
    fireEvent.click(screen.getByRole("button", { name: /Find @river/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Search failed");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/another league/)).toBeVisible();
    expect(screen.queryByRole("link", { name: /^Rank 79:/ })).toBeNull();
  });

  it("names each row link after everything the row shows", async () => {
    const board = {
      top: [entry({}), entry({ login: "octocat", displayLogin: "Octocat", name: null, rank: 4, score: 50, league: "comet", currentStreak: 0, badges: [] })],
      total: 2,
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(board))));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );

    const row = await screen.findByRole("link", {
      name: "Rank 3: Dan Abramov (@gaearon), Nova league, Pulse 69.7, Veteran, level 12, 4-day streak, new to the daily snapshots, badges: On fire: 3 days. Opens GitHub profile.",
    });
    expect(row).toHaveAttribute("href", "https://github.com/gaearon");
    for (const icon of row.querySelectorAll("svg")) expect(icon).toHaveAttribute("aria-hidden", "true");
    // An account without a name, streak or badges, and the reader's own row.
    expect(
      screen.getByRole("link", { name: "Rank 4 (you): Octocat (@Octocat), Comet league, Pulse 50.0, Veteran, level 12, new to the daily snapshots. Opens GitHub profile." }),
    ).toBeInTheDocument();
  });

  it("shows one league, keeps it in the URL and leaves out a reader from another league", async () => {
    const nova = entry({});
    const mine = entry({ login: "octocat", displayLogin: "Octocat", name: null, rank: 4, score: 50, league: "comet" });
    const byLeague: Record<string, ReturnType<typeof entry>[]> = { all: [nova, mine], nova: [nova], spark: [] };
    const fetchMock = vi.fn(async (url: string) => {
      const league = new URL(url, "https://gitbuddy.test").searchParams.get("league") ?? "all";
      return new Response(JSON.stringify({ top: byLeague[league], total: 2, me: mine }));
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/leaderboard?league=nova");
    const steps = window.history.length;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );

    const chips = within(screen.getByRole("group", { name: "Filter by league" }));
    expect(chips.getAllByRole("button").map((b) => b.textContent)).toEqual(["All", ...LEAGUES.map((l) => LEAGUE_LABELS[l])]);
    expect(chips.getByRole("button", { name: "Nova" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("link", { name: /^Rank 3: / })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Rank 4/ })).toBeNull();
    expect(screen.getByRole("heading", { name: "Top 50 in Nova" })).toBeInTheDocument();
    expect(document.title).toBe("Nova league · Leaderboard · GitBuddy");

    fireEvent.click(chips.getByRole("button", { name: "Spark" }));
    expect(window.location.search).toBe("?league=spark");
    expect(document.title).toBe("Spark league · Leaderboard · GitBuddy");
    // The old league's rows go at once; your card stays while the new league loads.
    expect(screen.queryByRole("link", { name: /^Rank 3: / })).toBeNull();
    expect(screen.getByText("#4")).toBeInTheDocument();
    expect(await screen.findByText("No one is in the Spark league right now.")).toBeInTheDocument();

    fireEvent.click(chips.getByRole("button", { name: "All" }));
    expect(window.location.search).toBe("");
    expect(document.title).toBe("Leaderboard · GitBuddy");
    expect(await screen.findByRole("link", { name: /^Rank 4 \(you\)/ })).toBeInTheDocument();
    await waitFor(() => expect(chips.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true"));
    expect(window.history.length).toBe(steps);
  });

  it("keeps your strip when a league fails to load and loads a league again when you return to it", async () => {
    const mine = entry({ login: "octocat", displayLogin: "Octocat", name: null, rank: 4, score: 50, league: "comet" });
    let comet = mine;
    const fetchMock = vi.fn(async (url: string) =>
      url.includes("league=spark")
        ? new Response(JSON.stringify({ error: "not_configured", message: "Down" }), { status: 503 })
        : new Response(JSON.stringify({ top: [comet], total: 2, me: comet })),
    );
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/leaderboard?league=comet");
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { staleTime: 600_000 } } })}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("#4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Spark" }));
    expect(await screen.findByText(/isn't set up on this deployment/)).toBeInTheDocument();
    expect(screen.getByText("#4")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /You're number 4\. Open My Profile/ })).toHaveAttribute("href", "/me");

    comet = { ...mine, rank: 2 };
    fireEvent.click(screen.getByRole("button", { name: "Comet" }));
    expect(await screen.findByText("#2")).toBeInTheDocument();
  });

  describe("Load more", () => {
    /** Serves `size` ranked developers in pages, like the API. */
    function serve(size: number) {
      const people = Array.from({ length: size }, (_, i) => `dev${i + 1}`);
      const state = { people, failMore: false };
      const fetchMock = vi.fn(async (url: string) => {
        const offset = Number(new URL(url, "https://gitbuddy.test").searchParams.get("offset") ?? 0);
        if (offset && state.failMore) return new Response(JSON.stringify({ error: "not_configured", message: "Down" }), { status: 503 });
        const all = state.people.map((login, i) => entry({ login, displayLogin: login, name: null, rank: i + 1 }));
        return new Response(
          JSON.stringify({ top: all.slice(offset, offset + 50), total: all.length, offset, hasMore: offset + 50 < all.length }),
        );
      });
      vi.stubGlobal("fetch", fetchMock);
      const client = new QueryClient();
      render(
        <QueryClientProvider client={client}>
          <LeaderboardPage />
        </QueryClientProvider>,
      );
      return { state, fetchMock, client };
    }
    const ranks = () => screen.getAllByRole("link", { name: /^Rank \d+/ }).map((a) => Number(/^Rank (\d+)/.exec(a.getAttribute("aria-label")!)![1]));
    const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

    it("appends the next pages and goes away at the end", async () => {
      const { fetchMock } = serve(120);
      fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
      await waitFor(() => expect(ranks()).toEqual(upTo(100)));
      expect(screen.getByRole("heading", { name: "Top 100" })).toBeInTheDocument();
      expect(screen.getByText("Showing 100 developers")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Load more" }));
      await waitFor(() => expect(ranks()).toEqual(upTo(120)));
      expect(screen.getByRole("heading", { name: "Top 120" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
      expect(fetchMock.mock.calls.map(([url]) => new URL(url, "https://gitbuddy.test").searchParams.get("offset"))).toEqual([null, "50", "100"]);
    });

    it("isn't there when the first page holds everyone", async () => {
      serve(50);
      await waitFor(() => expect(ranks()).toEqual(upTo(50)));
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    });

    it("says when a page fails and lets you try again", async () => {
      const { state } = serve(60);
      state.failMore = true;
      fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load more developers.");
      expect(ranks()).toEqual(upTo(50));

      state.failMore = false;
      fireEvent.click(screen.getByRole("button", { name: "Load more" }));
      await waitFor(() => expect(ranks()).toEqual(upTo(60)));
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("searches the loaded rows too, and hides the button while searching", async () => {
      serve(120);
      fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
      await waitFor(() => expect(ranks()).toEqual(upTo(100)));

      const search = screen.getByRole("searchbox", { name: /Search leaderboard/ });
      fireEvent.change(search, { target: { value: "dev77" } });
      expect(ranks()).toEqual([77]);
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

      fireEvent.change(search, { target: { value: "" } });
      expect(ranks()).toEqual(upTo(100));
      expect(screen.getByRole("button", { name: "Load more" })).toBeInTheDocument();
    });

    it("loads the rows below again when someone new enters the first page", async () => {
      const { state, client } = serve(60);
      fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
      await waitFor(() => expect(ranks()).toEqual(upTo(60)));

      state.people = ["newcomer", ...state.people];
      // The 20-second refresh reloads only the first page.
      await client.refetchQueries({ queryKey: ["leaderboard", 50] });
      await waitFor(() => expect(ranks()).toEqual(upTo(61)));
      expect(screen.getByRole("link", { name: /^Rank 51: dev50 / })).toBeInTheDocument();
    });
  });

  it("links to the ranking guide on the Docs page", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top: [], total: 0 }))));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("link", { name: "How ranking works" })).toHaveAttribute("href", "/docs");
    expect(screen.queryByRole("region", { name: "How ranking works" })).toBeNull();
    expect(screen.queryByText("What do leagues, titles and badges mean?")).toBeNull();
  });

  it("shows tooltips for visible and hidden badges", async () => {
    const badges = ["One", "Two", "Three", "Four", "Five"].map((label, i) => ({
      id: `b${i}`, tier: 1, label, description: "", icon: "zap",
    })) as unknown as RankedEntry["badges"];

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top: [entry({ badges })], total: 1 }))));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("+2")).toHaveAttribute(
      "title",
      `${TIER_NAMES[1]} · Four\n${TIER_NAMES[1]} · Five`,
    );
    for (const name of ["One", "Two", "Three"]) {
      expect(screen.getByTitle(`${TIER_NAMES[1]} · ${name}`)).toBeInTheDocument();
    }
  });

  it("loads the rows after Try again", async () => {
    // Three failures: the page retries twice before showing the error.
    const fail = async () => new Response("{}", { status: 500 });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top: [entry({})], total: 1 })))
      .mockImplementationOnce(fail).mockImplementationOnce(fail).mockImplementationOnce(fail));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }, { timeout: 5000 }));
    expect(await screen.findByRole("link", { name: /^Rank 3: / })).toBeInTheDocument();
  }, 10_000);
});

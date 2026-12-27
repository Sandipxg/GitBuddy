import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { LEAGUE_LABELS, LEAGUE_MIN, LEAGUES, type RankedEntry } from "../lib/leaderboard";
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
  rank: 3,
  currentStreak: 4,
  longestStreak: 9,
  prs: 1,
  commits: 1,
  reviews: 1,
  repos: 1,
  activeWeeks: 1,
  badges: [{ id: "on-fire", label: "On fire", description: "" }],
  ...over,
});

describe("LeaderboardPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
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
      name: "Rank 3: Dan Abramov (@gaearon), Nova league, Pulse 69.7, level 12, 4-day streak, badges: On fire. Opens GitHub profile.",
    });
    expect(row).toHaveAttribute("href", "https://github.com/gaearon");
    for (const icon of row.querySelectorAll("svg")) expect(icon).toHaveAttribute("aria-hidden", "true");
    // An account without a name, streak or badges, and the reader's own row.
    expect(
      screen.getByRole("link", { name: "Rank 4 (you): Octocat (@Octocat), Comet league, Pulse 50.0, level 12. Opens GitHub profile." }),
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

    fireEvent.click(chips.getByRole("button", { name: "Spark" }));
    expect(window.location.search).toBe("?league=spark");
    // The old league's rows go at once; your card stays while the new league loads.
    expect(screen.queryByRole("link", { name: /^Rank 3: / })).toBeNull();
    expect(screen.getByText("#4")).toBeInTheDocument();
    expect(await screen.findByText("No one is in the Spark league right now.")).toBeInTheDocument();

    fireEvent.click(chips.getByRole("button", { name: "All" }));
    expect(window.location.search).toBe("");
    expect(await screen.findByRole("link", { name: /^Rank 4 \(you\)/ })).toBeInTheDocument();
    await waitFor(() => expect(chips.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true"));
    expect(window.history.length).toBe(steps);
  });

  it("keeps your card when a league fails to load and loads a league again when you return to it", async () => {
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
    expect(screen.getByText("of 2")).toBeInTheDocument();

    comet = { ...mine, rank: 2 };
    fireEvent.click(screen.getByRole("button", { name: "Comet" }));
    expect(await screen.findByText("#2")).toBeInTheDocument();
  });

  it("lists every league with its minimum Pulse", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top: [], total: 0 }))));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );
    const legend = screen.getByText("What do leagues mean?").closest("details")!;
    const rows = within(legend).getAllByRole("listitem", { hidden: true }).map((li) => li.textContent);
    expect(rows).toEqual(LEAGUES.map((l) => `${LEAGUE_LABELS[l]}${LEAGUE_MIN[l]}+`));
  });
});

describe("shared leaderboard link", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("highlights a matching top row, using case-insensitive usernames", async () => {
    window.history.replaceState(null, "", "/leaderboard?user=GAEARON");
    const board = { top: [entry({}), entry({ login: "octocat", displayLogin: "Octocat", rank: 4 })], total: 2 };
    const fetch = vi.fn(async () => new Response(JSON.stringify(board)));
    vi.stubGlobal("fetch", fetch);
    render(<QueryClientProvider client={new QueryClient()}><LeaderboardPage /></QueryClientProvider>);
    const shared = await screen.findByRole("link", { name: /Rank 3:.*Shared rank/ });
    expect(shared).toHaveClass("is-shared");
    expect(shared).not.toHaveClass("is-me");
    expect(screen.getByRole("link", { name: /Rank 4 \(you\)/ })).not.toHaveClass("is-shared");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shows a shared rank below the top 50 without replacing the viewer's card", async () => {
    window.history.replaceState(null, "", "/leaderboard?user=visitor");
    const viewer = entry({ login: "octocat", displayLogin: "Octocat", name: "Own entry", rank: 55 });
    const shared = entry({ login: "visitor", displayLogin: "Visitor", name: "Shared entry", rank: 70 });
    const fetch = vi.fn(async (url: string) => new Response(JSON.stringify({
      top: [entry({})], total: 100, me: url.includes("user=visitor") ? shared : viewer,
    })));
    vi.stubGlobal("fetch", fetch);
    render(<QueryClientProvider client={new QueryClient()}><LeaderboardPage /></QueryClientProvider>);
    const row = await screen.findByRole("link", { name: /Rank 70:.*Shared rank/ });
    expect(row).toHaveClass("is-shared");
    expect(row).not.toHaveClass("is-me");
    expect(screen.getByRole("link", { name: /Rank 55 \(you\)/ })).toHaveClass("is-me");
    expect(within(screen.getByRole("complementary", { name: "Your rank card" })).getByText("Own entry")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/leaderboard?limit=1&user=visitor", expect.anything());
  });

  it("keeps a shared target and the reader separate while changing league filters", async () => {
    window.history.replaceState(null, "", "/leaderboard?league=nova&user=visitor");
    const viewer = entry({ login: "octocat", displayLogin: "Octocat", name: "Own entry", league: "comet", rank: 55 });
    const shared = entry({ login: "visitor", displayLogin: "Visitor", name: "Shared entry", league: "nova", rank: 70 });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const q = new URL(url, "https://gitbuddy.test").searchParams;
      const league = q.get("league");
      return new Response(JSON.stringify({
        top: league === "comet" ? [viewer] : [entry({})],
        total: 100, me: q.get("user") === "visitor" ? shared : viewer,
      }));
    }));
    render(<QueryClientProvider client={new QueryClient()}><LeaderboardPage /></QueryClientProvider>);
    expect(await screen.findByRole("link", { name: /Rank 70:.*Shared rank/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Rank 55/ })).toBeNull();
    expect(within(screen.getByRole("complementary", { name: "Your rank card" })).getByText("Own entry")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Comet" }));
    expect(window.location.search).toBe("?league=comet&user=visitor");
    expect(await screen.findByText("@visitor isn't in the Comet league.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Shared rank/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Rank 55 \(you\)/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(window.location.search).toBe("?user=visitor");
    expect(await screen.findByRole("link", { name: /Rank 70:.*Shared rank/ })).toBeInTheDocument();
  });

  it("handles an unavailable shared rank without falsely highlighting a row", async () => {
    window.history.replaceState(null, "", "/leaderboard?user=missing");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify({
      top: [entry({})], total: 1, me: url.includes("user=missing") ? null : entry({ login: "octocat", rank: 2 }),
    }))));
    render(<QueryClientProvider client={new QueryClient()}><LeaderboardPage /></QueryClientProvider>);
    expect(await screen.findByText("@missing isn't on the board yet.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Shared rank/ })).toBeNull();
  });
});

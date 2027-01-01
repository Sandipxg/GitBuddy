import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

describe("LeaderboardPage badge details", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  const badge = (id: RankedEntry["badges"][number]["id"], tier: 1 | 2 | 3 | 4, label: string, description = "") => ({
    id,
    tier,
    label,
    description,
    icon: "zap" as const,
  });

  const badges: RankedEntry["badges"] = [
    badge("rank", 3, "Podium", "In the top 3 of the GitBuddy board"),
    badge("pull-requests", 2, "25 PRs", "25+ PRs in the last 12 months"),
    badge("streak", 1, "7-day streak", "Contributed 7 days in a row (last 12 months)"),
    badge("founder", 3, "Founding 100", "One of the first 100 developers on the GitBuddy board"),
    badge("reviews", 1, "First review", "1+ reviews in the last 12 months"),
  ];

  /** Stats that really earn these badges, so progress comes from the scoring rules. */
  const many = entry({
    rank: 3,
    joinOrder: 7,
    prs: 40,
    longestStreak: 9,
    currentStreak: 4,
    reviews: 1,
    badges,
  });

  async function renderBoard(...entries: ReturnType<typeof entry>[]) {
    let top = entries;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top, total: top.length }))));
    const client = new QueryClient();
    const view = render(
      <QueryClientProvider client={client}>
        <LeaderboardPage />
      </QueryClientProvider>,
    );
    const link = await screen.findByRole("link", { name: /^Rank 3: / });
    return {
      ...view,
      link,
      user: userEvent.setup(),
      refresh: async (...next: ReturnType<typeof entry>[]) => {
        top = next;
        await act(() => client.invalidateQueries());
      },
    };
  }

  const prButton = () => screen.getByRole("button", { name: "Silver 25 PRs, details for @gaearon" });
  const dialog = () => screen.getByRole("dialog");

  it("keeps the profile link and the badge buttons as siblings", async () => {
    const { link, container } = await renderBoard(many);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(link).queryByRole("button")).toBeNull();
    expect(container.querySelector("a button, button a, button button, a a")).toBeNull();
    expect(container.querySelector('[aria-hidden="true"] :is(a, button)')).toBeNull();
    expect(prButton().closest("li")).toBe(link.closest("li"));
  });

  it("renders a row without badges", async () => {
    const { link } = await renderBoard(entry({ badges: [] }));
    expect(within(link.closest("li")!).queryByRole("button")).toBeNull();
  });

  it.each(["{Enter}", " "])("opens with the %j key, takes focus and gives it back on Escape", async (key) => {
    const { user, link } = await renderBoard(many);
    link.focus();
    await user.tab();
    await user.tab();
    expect(prButton()).toHaveFocus();

    await user.keyboard(key);
    expect(within(dialog()).getByRole("button", { name: "Close" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(prButton()).toHaveFocus();
  });

  it("closes from the close button and the backdrop, not from inside the dialog", async () => {
    const { user } = await renderBoard(many);
    await user.click(prButton());
    await user.click(within(dialog()).getByRole("heading", { name: "Pull requests" }));
    expect(dialog()).toBeInTheDocument();
    await user.click(within(dialog()).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(prButton()).toHaveFocus();

    await user.click(prButton());
    fireEvent.mouseDown(document.querySelector(".modal-backdrop")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(prButton()).toHaveFocus();
  });

  it("describes an earned badge and its next tier from the developer's numbers", async () => {
    const { user } = await renderBoard(many);
    await user.click(prButton());
    const view = within(dialog());
    expect(view.getByText("Earned")).toBeInTheDocument();
    expect(view.getByText("Silver · 25 PRs")).toBeInTheDocument();
    expect(view.getByText("25+ PRs in the last 12 months")).toBeInTheDocument();
    const bar = view.getByRole("progressbar", { name: "Next tier: Gold" });
    expect(bar).toHaveAttribute("aria-valuetext", "40 of 100 PRs");
    expect(view.getByRole("link", { name: "View in badge guide" })).toHaveAttribute("href", "/docs#badge-pull-requests-2");
  });

  it("shows a single-tier badge without progress", async () => {
    const { user } = await renderBoard(many);
    await user.click(screen.getByRole("button", { name: /^Show 2 more badges/ }));
    await user.click(within(dialog()).getByRole("button", { name: /Founding 100/ }));
    expect(within(dialog()).getByText("Single-tier badge · Founding 100")).toBeInTheDocument();
    expect(within(dialog()).queryByRole("progressbar")).toBeNull();
    expect(dialog()).not.toHaveTextContent(/NaN|undefined/);
  });

  it("says when the top tier is reached", async () => {
    const top = entry({ prs: 300, badges: [badge("pull-requests", 4, "250 PRs")] });
    const { user } = await renderBoard(top);
    await user.click(screen.getByRole("button", { name: "Legendary 250 PRs, details for @gaearon" }));
    expect(within(dialog()).getByText("Top tier: there is nothing higher to reach.")).toBeInTheDocument();
    expect(within(dialog()).queryByRole("progressbar")).toBeNull();
  });

  it("copes with a badge the app doesn't know", async () => {
    const unknown = badge("mystery" as never, 1, "Mystery", "Something new");
    const { user } = await renderBoard(entry({ badges: [unknown] }));
    await user.click(screen.getByRole("button", { name: /^Bronze Mystery/ }));
    expect(within(dialog()).getByText("Something new")).toBeInTheDocument();
    expect(within(dialog()).queryByRole("link")).toBeNull();
  });

  it("lists the badges behind +N, opens each one and returns focus along the way", async () => {
    const { user } = await renderBoard(many);
    const more = screen.getByRole("button", { name: "Show 2 more badges for @gaearon" });
    more.focus();
    await user.keyboard("{Enter}");
    for (const [item, heading] of [
      [/Founding 100/, "Founding 100"],
      [/First review/, "Reviewer"],
    ] as const) {
      await user.click(within(dialog()).getByRole("button", { name: item }));
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      expect(within(dialog()).getByRole("heading", { name: heading })).toBeInTheDocument();
      const back = within(dialog()).getByRole("button", { name: "Back to more badges" });
      expect(back).toHaveFocus();
      await user.click(back);
      expect(within(dialog()).getByRole("button", { name: item })).toHaveFocus();
    }
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(more).toHaveFocus();
  });

  it("has no +N for exactly three badges", async () => {
    await renderBoard(entry({ badges: badges.slice(0, 3) }));
    expect(screen.queryByRole("button", { name: /more badge/ })).toBeNull();
  });

  it("shows new progress and keeps focus through a refresh, then returns to the badge", async () => {
    const { user, refresh } = await renderBoard(many);
    await user.click(prButton());
    const guide = within(dialog()).getByRole("link", { name: "View in badge guide" });
    guide.focus();
    // Same badges and tiers, so the memoised row skips this update.
    await refresh({ ...many, prs: 60 });
    await waitFor(() => expect(within(dialog()).getByRole("progressbar")).toHaveAttribute("aria-valuetext", "60 of 100 PRs"));
    expect(guide).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(prButton()).toHaveFocus();
  });

  it.each([
    ["the +N button", ["pull-requests"], "button", "Show 1 more badge for @gaearon"],
    ["the row's link", ["pull-requests", "reviews"], "link", /^Rank 3: /],
  ] as const)("moves focus to %s when a refresh removes the badge", async (_, gone, role, name) => {
    const { user, refresh } = await renderBoard(many);
    await user.click(prButton());
    await refresh({ ...many, prs: 0, reviews: 0, badges: badges.filter((b) => !(gone as readonly string[]).includes(b.id)) });
    await waitFor(() => expect(within(dialog()).getByText("Locked")).toBeInTheDocument());
    await user.keyboard("{Escape}");
    expect(screen.getByRole(role, { name })).toHaveFocus();
  });

  it("goes to the badge in the guide", async () => {
    const { user } = await renderBoard(many);
    await user.click(prButton());
    await user.click(within(dialog()).getByRole("link", { name: "View in badge guide" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.location.pathname + window.location.hash).toBe("/docs#badge-pull-requests-2");
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import type { RankedEntry } from "../lib/leaderboard";
import HeroBoard from "./HeroBoard";

const session = vi.hoisted(() => ({ data: null as { user: { login: string } } | null }));

vi.mock("../lib/authClient", () => ({
  authClient: { useSession: () => ({ data: session.data, error: null }) },
}));

const entry = (over: Partial<RankedEntry>) => ({
  login: "gaearon",
  displayLogin: "gaearon",
  name: "Dan Abramov",
  avatarUrl: "https://example.com/a.png",
  score: 90,
  league: "nova",
  level: 12,
  title: "Veteran",
  rank: 1,
  joinOrder: 7,
  contributions: 1300,
  currentStreak: 4,
  longestStreak: 9,
  prs: 1,
  commits: 1,
  reviews: 1,
  repos: 1,
  activeWeeks: 1,
  badges: [],
  ...over,
});

const stubBoard = (board: object) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(board))));

const renderBoard = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}>
      <HeroBoard />
    </QueryClientProvider>,
  );

describe("HeroBoard", () => {
  afterEach(() => {
    session.data = null;
    vi.unstubAllGlobals();
  });

  it("shows the top three with rank, name and score", async () => {
    stubBoard({
      top: [
        entry({}),
        entry({ login: "second", name: "Second Dev", rank: 2, score: 80 }),
        entry({ login: "third", name: "Third Dev", rank: 3, score: 70 }),
      ],
      total: 3,
    });
    renderBoard();

    await screen.findByText("Dan Abramov");
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    const expected = [
      ["1", "Dan Abramov", "90.0"],
      ["2", "Second Dev", "80.0"],
      ["3", "Third Dev", "70.0"],
    ];
    expected.forEach((texts, i) => {
      for (const text of texts) expect(within(rows[i]).getByText(text)).toBeInTheDocument();
    });
  });



  it("says the board is empty", async () => {
    stubBoard({ top: [], total: 0 });
    renderBoard();

    expect(await screen.findByText(/No one's on the board yet/)).toBeInTheDocument();
  });

  it("says the board is taking a break when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "down" }), { status: 503 })));
    renderBoard();

    expect(await screen.findByText(/taking a break/)).toBeInTheDocument();
  });

  it("links a signed-out visitor to the leaderboard", () => {
    stubBoard({ top: [], total: 0 });
    renderBoard();

    expect(screen.getByRole("link", { name: /Where do you rank\?/ })).toHaveAttribute("href", "/leaderboard");
  });

  it("shows your row and the gap to the podium when you are ranked 5th", async () => {
    session.data = { user: { login: "Octocat" } };
    stubBoard({
      top: [
        entry({}),
        entry({ login: "second", rank: 2, score: 80 }),
        entry({ login: "third", rank: 3, score: 70 }),
      ],
      total: 5,
      me: entry({ login: "octocat", displayLogin: "Octocat", rank: 5, score: 62.5 }),
    });
    renderBoard();

    const row = (await screen.findByText("You")).closest("li")!;
    const myList = row.closest("ol")!;
    const gap = await screen.findByText("7.5 Pulse to the podium");

    expect(within(row).getByText("5")).toBeInTheDocument();
    expect(myList).toContainElement(row);
    expect(Array.from(myList.children).every((child) => child.tagName === "LI")).toBe(true);
    expect(gap.previousElementSibling).toBe(myList);
    expect(gap.parentElement).toHaveClass("hb-me");
  });
  });

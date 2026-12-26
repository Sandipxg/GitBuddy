import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { RankedEntry } from "../lib/leaderboard";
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
  afterEach(() => vi.unstubAllGlobals());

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
});

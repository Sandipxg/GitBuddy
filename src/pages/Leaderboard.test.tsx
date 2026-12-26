import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import LeaderboardPage from "./Leaderboard";
import type { RankedEntry } from "../lib/leaderboard";

vi.mock("../lib/authClient", () => ({
  authClient: { useSession: () => ({ data: { user: { login: "octocat" } }, error: null }) },
  signInWithGithub: vi.fn(),
}));

vi.mock("../components/SiteChrome", () => ({
  SiteNav: () => null,
  SiteFooter: () => null,
}));

const lastCheckedAt = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
const entry: RankedEntry = {
  login: "octocat", displayLogin: "octocat", name: "Octocat", avatarUrl: "https://example.com/avatar.png",
  activeWeeks: 10, currentStreak: 2, longestStreak: 4, contributions: 50,
  commits: 40, prs: 5, reviews: 2, repos: 3, checks: 1,
  firstCheckedAt: lastCheckedAt, lastCheckedAt,
  score: 25, league: "flame", level: 3, rank: 1, badges: [],
};

function renderLeaderboard(entries: RankedEntry[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(["leaderboard", 50, "octocat"], { top: entries, total: entries.length });
  const view = render(<QueryClientProvider client={client}><LeaderboardPage /></QueryClientProvider>);
  return { ...view, client };
}

describe("Leaderboard rank card freshness", () => {
  it("shows when the user's rank was last checked, with the exact date on hover", () => {
    const { unmount, client } = renderLeaderboard([entry]);
    const card = within(screen.getByRole("complementary", { name: "Your rank card" }));
    const time = card.getByText("3 hours ago");
    expect(time).toHaveAttribute("datetime", lastCheckedAt);
    expect(time).toHaveAttribute("title", new Date(lastCheckedAt).toLocaleString());
    expect(time.parentElement).toHaveTextContent("Updated 3 hours ago");
    unmount();
    client.clear();
  });

  it("does not show a last check for a user who isn't ranked", () => {
    const { unmount, client } = renderLeaderboard([]);
    const card = within(screen.getByRole("complementary", { name: "Your rank card" }));
    expect(card.getByText("Your card appears here")).toBeInTheDocument();
    expect(card.queryByText(/updated/i)).not.toBeInTheDocument();
    unmount();
    client.clear();
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { rankEntries } from "../server/scoring";
import MyProfile from "./MyProfile";

vi.mock("../lib/authClient", () => ({ authClient: { useSession: () => ({ data: { user: { login: "Octocat" } }, error: null }) } }));

const [me] = rankEntries([
  { login: "octocat", displayLogin: "Octocat", name: "The Octocat", avatarUrl: "https://example.com/a.png", checks: 1, firstCheckedAt: "2026-12-20T00:00:00Z", lastCheckedAt: "2026-12-28T00:00:00Z", activeWeeks: 30, currentStreak: 4, longestStreak: 12, contributions: 560, commits: 480, prs: 17, reviews: 2, repos: 9 },
]);

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MyProfile />
    </QueryClientProvider>,
  );

describe("MyProfile", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the card, rank, Pulse and every badge", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-28T03:00:00Z"));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top: [me], total: 140, me }))));
    renderPage();
    expect(await screen.findByRole("img", { name: /GitBuddy card for @Octocat: number 1/ })).toHaveAttribute("src", "/api/card?user=Octocat");
    expect(screen.getByText("of 140 on the board")).toBeInTheDocument();
    const updated = screen.getByText("Updated");
    const time = screen.getByText("3 hours ago");
    expect(updated).toContainElement(time);
    expect(time).toHaveAttribute("datetime", "2026-12-28T00:00:00.000Z");
    expect(time).toHaveAttribute("title", new Date(me.lastCheckedAt).toLocaleString());
    expect(screen.getByRole("button", { name: /Download PNG/ })).toBeInTheDocument();
    // Shares point at the card page, whose link preview is the card.
    expect(screen.getByRole("link", { name: "Post on X" }).getAttribute("href")).toContain(encodeURIComponent("https://gitbuddy-project.vercel.app/card/Octocat"));
    expect(screen.getByRole("link", { name: "Share on LinkedIn" }).getAttribute("href")).toContain(encodeURIComponent("/card/Octocat"));
    expect(screen.queryByText("Copy image link")).toBeNull();
    const shelf = screen.getByLabelText("Your badges");
    expect(shelf).toHaveTextContent("Founding 100");
    // Every tier is its own medal; a locked one says when it unlocks.
    expect(shelf.querySelectorAll(".shelf__tiers li")).toHaveLength(37);
    expect(screen.getByLabelText("Gold · 100 PRs: Unlocks at 100 PRs · you have 17")).toHaveClass("is-locked");
    expect(screen.getByLabelText(/^Bronze · First PR: unlocked/)).toHaveClass("is-earned");
  });

  it("offers a rank check when you're not on the board", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ top: [], total: 3, me: null }))));
    renderPage();
    expect(await screen.findByText("You're not on the board yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check my rank" })).toBeEnabled();
    expect(screen.queryByText("Updated")).not.toBeInTheDocument();
  });
});

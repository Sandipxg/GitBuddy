import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBoard, type Board } from "../lib/leaderboard";
import HeroBoard from "./HeroBoard";

vi.mock("../lib/authClient", () => ({
  authClient: { useSession: () => ({ data: { user: { login: "octocat" } } }) },
}));

vi.mock("../lib/leaderboard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/leaderboard")>();
  return { ...actual, fetchBoard: vi.fn() };
});

function entry(login: string, rank: number, score: number): Board["top"][number] {
  return {
    login,
    displayLogin: login,
    name: null,
    avatarUrl: "https://example.com/avatar.png",
    activeWeeks: 1,
    currentStreak: 1,
    longestStreak: 1,
    contributions: 1,
    commits: 1,
    prs: 1,
    reviews: 1,
    repos: 1,
    checks: 1,
    firstCheckedAt: "2026-01-01T00:00:00.000Z",
    lastCheckedAt: "2026-01-01T00:00:00.000Z",
    score,
    league: "spark",
    level: 1,
    title: "Newcomer",
    rank,
    joinOrder: rank,
    badges: [],
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("HeroBoard", () => {
  it("keeps the podium gap paragraph outside the ordered list", async () => {
    vi.mocked(fetchBoard).mockResolvedValue({
      top: [entry("first", 1, 80), entry("second", 2, 70), entry("third", 3, 60)],
      total: 4,
      me: entry("octocat", 4, 50),
    });

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <HeroBoard />
      </QueryClientProvider>,
    );

    const gap = await screen.findByText("10.0 Pulse to the podium");
    const myList = gap.previousElementSibling;

    expect(myList?.tagName).toBe("OL");
    expect(myList?.nextElementSibling).toBe(gap);
    expect(gap.parentElement).toHaveClass("hb-me");
    expect(Array.from(myList?.children ?? []).every((child) => child.tagName === "LI")).toBe(true);
  });
});

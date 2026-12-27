import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContributionGraph, { buildCalendarGrid, type ContributionDay } from "./ContributionGraph";

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("buildCalendarGrid", () => {
  it("returns empty weeks and labels for empty input", () => {
    expect(buildCalendarGrid([])).toEqual({ weeks: [], monthLabels: [] });
  });

  it("pads the opening week based on UTC day of week", () => {
    // 2026-01-07 is a Wednesday (UTC day 3)
    const days: ContributionDay[] = [
      { date: "2026-01-07", count: 2, level: 1 },
      { date: "2026-01-08", count: 0, level: 0 },
      { date: "2026-01-09", count: 5, level: 3 },
      { date: "2026-01-10", count: 1, level: 1 },
      { date: "2026-01-11", count: 4, level: 2 },
    ];

    const { weeks, monthLabels } = buildCalendarGrid(days);
    expect(weeks).toHaveLength(2);
    expect(weeks[0].slice(0, 3)).toEqual([null, null, null]);
    expect(weeks[0][3]?.date).toBe("2026-01-07");
    expect(weeks[1][0]?.date).toBe("2026-01-11");
    expect(monthLabels).toEqual([{ col: 0, label: "Jan" }]);
  });

  it("replaces a cramped partial first month label when the next month starts within 3 columns", () => {
    // 2025-12-28 (Sun) .. 2026-01-17 (Sat) -> Dec starts col 0, Jan starts col 1 -> Jan replaces Dec
    const days: ContributionDay[] = [];
    const start = new Date("2025-12-28T00:00:00Z");
    for (let i = 0; i < 21; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      days.push({ date: d.toISOString().slice(0, 10), count: i, level: i % 5 });
    }

    const { monthLabels } = buildCalendarGrid(days);
    expect(monthLabels).toEqual([{ col: 1, label: "Jan" }]);
  });
});

describe("ContributionGraph", () => {
  it("renders inline SVG cells and contribution count from the API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          total: { lastYear: 12 },
          contributions: [
            { date: "2026-05-04", count: 4, level: 2 },
            { date: "2026-05-05", count: 8, level: 4 },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    renderWithQuery(<ContributionGraph username="octocat" />);

    const expectedDate = new Date("2026-05-04T00:00:00Z").toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });

    expect(await screen.findByText(`${(12).toLocaleString()} contributions in the last year`)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "octocat's GitHub contribution calendar" })).toBeInTheDocument();
    expect(screen.getByText(`4 contributions on ${expectedDate}`)).toBeInTheDocument();
  });

  it("shows empty message on 404 without flashing fallback image", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 404 }));

    renderWithQuery(<ContributionGraph username="nonexistent-user" />);

    expect(await screen.findByText("No contribution activity found.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("uses brand-colored ghchart fallback when API fails with 500", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 500 }));

    renderWithQuery(<ContributionGraph username="octocat" />);

    await waitFor(() => {
      const img = screen.getByRole("img", { name: "octocat's GitHub contribution calendar" });
      expect(img).toHaveAttribute("src", "https://ghchart.rshah.org/7c3aed/octocat");
    });
  });
});

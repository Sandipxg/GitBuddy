
import { render, screen, within } from "@testing-library/react";
import { BADGE_FAMILIES, LEAGUE_LABELS, LEAGUE_MIN, LEAGUES } from "../lib/leaderboard";
import DocsPage from "./Docs";

vi.mock("../lib/authClient", () => ({
  authClient: {
    useSession: () => ({ data: null, error: null }),
  },
  signInWithGithub: vi.fn(),
}));

describe("DocsPage", () => {
  it("explains leagues, titles and every badge", () => {
    render(<DocsPage />);
    const guide = screen.getByRole("region", { name: "How ranking works" });

    for (const l of LEAGUES) {
      expect(within(guide).getByText(LEAGUE_LABELS[l])).toBeInTheDocument();
    }

    expect(within(guide).getByText(`${LEAGUE_MIN.supernova}–100`)).toBeInTheDocument();
    expect(within(guide).getByText(`${LEAGUE_MIN.spark}–14.9`)).toBeInTheDocument();
    expect(within(guide).getByText(`${LEAGUE_MIN.nova}–79.9`)).toBeInTheDocument();

    const bounds = [...guide.querySelectorAll(".lb-guide__range")].flatMap(
      (r) => r.textContent!.split("–"),
    );

    expect(new Set(bounds).size).toBe(LEAGUES.length * 2);

    expect(
      within(guide).getByText(
        new RegExp(`^${BADGE_FAMILIES.length} embroidered badges`),
      ),
    ).toBeInTheDocument();

    for (const f of BADGE_FAMILIES) {
      expect(within(guide).getAllByText(f.name).length).toBeGreaterThan(0);
      expect(document.getElementById(`badge-${f.id}`)).toBeInTheDocument();
    }

    expect(document.getElementById("badge-reviews")).toBeInTheDocument();
    expect(within(guide).getByText("Legend")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Check my rank/ })).toHaveAttribute(
      "href",
      "/leaderboard",
    );

    expect(screen.getByRole("link", { name: "Docs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});


import { render, screen } from "@testing-library/react";
import { BADGE_FAMILIES } from "../../lib/leaderboard";
import { BadgeGrid } from "./RankParts";

describe("BadgeGrid", () => {
  it("links every badge to its matching ranking guide entry", () => {
    render(<BadgeGrid entry={null} />);

    for (const family of BADGE_FAMILIES) {
      const link = screen.getByRole("link", {
        name: `Read about ${family.name} badge in the ranking guide`,
      });

      expect(link).toHaveAttribute("href", `/docs#badge-${family.id}`);
    }
  });

  it("links the Reviewer badge to the reviews guide entry", () => {
    render(<BadgeGrid entry={null} />);

    expect(
      screen.getByRole("link", {
        name: "Read about Reviewer badge in the ranking guide",
      }),
    ).toHaveAttribute("href", "/docs#badge-reviews");
  });
});

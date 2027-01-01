import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BadgeGrid, BadgeShelf } from "./RankParts";
import RankingGuide from "./RankingGuide";
import { BADGE_FAMILIES, type RankedEntry } from "../../lib/leaderboard";

const entry = {
  login: "octocat",
  displayLogin: "octocat",
  rank: 40,
  joinOrder: 150,
  activeWeeks: 5,
  currentStreak: 0,
  longestStreak: 2,
  contributions: 30,
  commits: 20,
  prs: 8,
  reviews: 0,
  repos: 2,
  badges: [],
} as unknown as RankedEntry;

describe("badge details outside the board", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("opens locked and earned badges from the badge grid", async () => {
    const user = userEvent.setup();
    render(<BadgeGrid entry={entry} />);
    expect(screen.getAllByRole("button")).toHaveLength(BADGE_FAMILIES.length);

    await user.click(screen.getByRole("button", { name: /^Reviewer\. Locked: / }));
    let view = within(screen.getByRole("dialog"));
    expect(view.getByText("Locked")).toBeInTheDocument();
    expect(view.getByRole("progressbar", { name: "Progress to Bronze" })).toHaveAttribute("aria-valuetext", "0 of 1 reviews");
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /^Bronze · First PR/ }));
    view = within(screen.getByRole("dialog"));
    expect(view.getByText("Earned")).toBeInTheDocument();
    expect(view.getByRole("progressbar", { name: "Next tier: Silver" })).toHaveAttribute("aria-valuenow", "8");
  });

  it("opens a locked tier from My Profile's shelf, aiming at that tier", async () => {
    const user = userEvent.setup();
    render(<BadgeShelf entry={entry} />);
    const medal = screen.getByRole("button", { name: /^Gold · 100 PRs/ });
    await user.click(medal);
    const view = within(screen.getByRole("dialog"));
    expect(view.getByText("Locked")).toBeInTheDocument();
    expect(view.getByRole("progressbar", { name: "Progress to Gold" })).toHaveAttribute("aria-valuetext", "8 of 100 PRs");
    await user.keyboard("{Escape}");
    expect(medal).toHaveFocus();
  });

  it("describes a guide tier without calling it earned or locked", async () => {
    const user = userEvent.setup();
    render(<RankingGuide />);
    await user.click(screen.getByRole("button", { name: "Pull requests: Silver 25 PRs, details" }));
    const view = within(screen.getByRole("dialog"));
    expect(view.getByText("Requirement")).toBeInTheDocument();
    expect(view.getByRole("heading", { name: "Next tier: Gold" })).toBeInTheDocument();
    expect(view.queryByText(/^(Earned|Locked)$/)).toBeNull();
    expect(view.queryByRole("progressbar")).toBeNull();
    expect(view.getByRole("link", { name: "View in badge guide" })).toHaveAttribute("href", "/docs#badge-pull-requests-2");
  });

  it("gives every guide tier a unique id and focuses the one in the URL", async () => {
    window.history.replaceState(null, "", "/docs#badge-streak-3");
    const { container } = render(<RankingGuide />);
    const ids = Array.from(container.querySelectorAll("[id]"), (el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    await waitFor(() => expect(document.getElementById("badge-streak-3")).toHaveFocus());
  });
});

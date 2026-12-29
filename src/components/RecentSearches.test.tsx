import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { navigate } from "../lib/router";
import { useRecents } from "../stores/recents";
import { RecentComparisons, RecentProfiles, RecentRepos } from "./RecentSearches";

vi.mock("../lib/router", () => ({ navigate: vi.fn() }));

describe("RecentSearches", () => {
  beforeEach(() => {
    useRecents.getState().clear();
    vi.mocked(navigate).mockReset();
  });

  it("renders nothing when there are no recents", () => {
    const p = render(<RecentProfiles />);
    expect(p.container).toBeEmptyDOMElement();
    const c = render(<RecentComparisons />);
    expect(c.container).toBeEmptyDOMElement();
    const r = render(<RecentRepos />);
    expect(r.container).toBeEmptyDOMElement();
  });

  it("renders profiles, respects case-insensitive exclude, navigates, and removes one chip", async () => {
    const user = userEvent.setup();
    const s = useRecents.getState();
    s.addProfile({ login: "octocat", avatarUrl: "", name: "Octo Cat" });
    s.addProfile({ login: "torvalds", avatarUrl: "", name: "Linus" });

    render(<RecentProfiles exclude="OCTOCAT" />);
    expect(screen.queryByRole("button", { name: "octocat" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "torvalds" }));
    expect(navigate).toHaveBeenCalledWith({ name: "analyze", username: "torvalds" });

    await user.click(screen.getByRole("button", { name: "Remove torvalds from recents" }));
    expect(useRecents.getState().profiles.map((p) => p.login)).toEqual(["octocat"]);
  });

  it("renders comparisons and navigates when clicked", async () => {
    const user = userEvent.setup();
    useRecents.getState().addComparison("alice", "bob");
    render(<RecentComparisons />);
    await user.click(screen.getByRole("button", { name: /alice\s+vs\s+bob/i }));
    expect(navigate).toHaveBeenCalledWith({ name: "compare", first: "alice", second: "bob" });
  });

  it("renders repos, excludes case-insensitively, navigates, and removes one chip", async () => {
    const user = userEvent.setup();
    const s = useRecents.getState();
    s.addRepo({ fullName: "octo/alpha", avatarUrl: "" });
    s.addRepo({ fullName: "octo/beta", avatarUrl: "" });

    render(<RecentRepos exclude="OCTO/ALPHA" />);
    expect(screen.queryByRole("button", { name: "octo/alpha" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "octo/beta" }));
    expect(navigate).toHaveBeenCalledWith({ name: "repo", owner: "octo", repo: "beta" });

    await user.click(screen.getByRole("button", { name: "Remove octo/beta from recents" }));
    expect(useRecents.getState().repos.map((r) => r.fullName)).toEqual(["octo/alpha"]);
  });
});

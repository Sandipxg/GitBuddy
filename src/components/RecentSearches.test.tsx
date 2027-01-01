import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { navigate } from "../lib/router";
import { useRecents } from "../stores/recents";
import { RecentComparisons, RecentProfiles, RecentRepos } from "./RecentSearches";

vi.mock("../lib/router", () => ({ navigate: vi.fn() }));

const reset = () => {
  useRecents.getState().clear();
  localStorage.clear();
};

beforeEach(() => {
  reset();
  vi.mocked(navigate).mockClear();
});

afterEach(reset);

// The store puts the newest entry first, so these end up in reverse order.
function seedProfiles(...logins: string[]) {
  for (const login of logins) useRecents.getState().addProfile({ login, avatarUrl: `/${login}.png`, name: null });
}

function seedRepos(...names: string[]) {
  for (const fullName of names) useRecents.getState().addRepo({ fullName, avatarUrl: "/repo.png" });
}

describe("RecentProfiles", () => {
  it("renders nothing with no recent profiles", () => {
    const { container } = render(<RecentProfiles />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a chip for each recent profile", () => {
    seedProfiles("octocat", "hubot");
    render(<RecentProfiles />);
    expect(screen.getByRole("button", { name: "octocat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "hubot" })).toBeInTheDocument();
  });

  it("hides the excluded profile regardless of letter case and keeps the others", () => {
    seedProfiles("OctoCat", "hubot");
    render(<RecentProfiles exclude="oCTOcAT" />);
    expect(screen.queryByRole("button", { name: "OctoCat" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove OctoCat from recents" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "hubot" })).toBeInTheDocument();
  });

  it("renders nothing when the only profile is excluded", () => {
    seedProfiles("octocat");
    const { container } = render(<RecentProfiles exclude="OCTOCAT" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens the profile's analysis when its chip is clicked", async () => {
    seedProfiles("hubot", "octocat");
    render(<RecentProfiles />);
    await userEvent.click(screen.getByRole("button", { name: "octocat" }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "analyze", username: "octocat" });
  });

  it("removes only the chosen chip, without navigating", async () => {
    seedProfiles("monalisa", "hubot", "octocat");
    render(<RecentProfiles />);
    await userEvent.click(screen.getByRole("button", { name: "Remove hubot from recents" }));
    expect(screen.queryByRole("button", { name: "hubot" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "octocat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "monalisa" })).toBeInTheDocument();
    expect(useRecents.getState().profiles.map((p) => p.login)).toEqual(["octocat", "monalisa"]);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe("RecentComparisons", () => {
  it("renders nothing with no recent comparisons", () => {
    const { container } = render(<RecentComparisons />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens the comparison with both users in their original order", async () => {
    useRecents.getState().addComparison("octocat", "hubot");
    useRecents.getState().addComparison("monalisa", "defunkt");
    render(<RecentComparisons />);
    expect(screen.getByRole("button", { name: "monalisa vs defunkt" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "octocat vs hubot" }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "compare", first: "octocat", second: "hubot" });
  });
});

describe("RecentRepos", () => {
  it("renders nothing with no recent repositories", () => {
    const { container } = render(<RecentRepos />);
    expect(container).toBeEmptyDOMElement();
  });

  it("hides the excluded repository regardless of letter case and keeps the others", () => {
    seedRepos("Octo/Hello-World", "hubot/scripts");
    render(<RecentRepos exclude="octo/hello-world" />);
    expect(screen.queryByRole("button", { name: "Octo/Hello-World" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "hubot/scripts" })).toBeInTheDocument();
  });

  it("renders nothing when the only repository is excluded", () => {
    seedRepos("octo/hello-world");
    const { container } = render(<RecentRepos exclude="OCTO/HELLO-WORLD" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("splits the full name into owner and repo when a chip is clicked", async () => {
    seedRepos("octo/hello-world");
    render(<RecentRepos />);
    await userEvent.click(screen.getByRole("button", { name: "octo/hello-world" }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({ name: "repo", owner: "octo", repo: "hello-world" });
  });

  it("removes only the chosen chip, without navigating", async () => {
    seedRepos("octo/hello-world", "hubot/scripts");
    render(<RecentRepos />);
    await userEvent.click(screen.getByRole("button", { name: "Remove octo/hello-world from recents" }));
    expect(screen.queryByRole("button", { name: "octo/hello-world" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "hubot/scripts" })).toBeInTheDocument();
    expect(useRecents.getState().repos.map((r) => r.fullName)).toEqual(["hubot/scripts"]);
    expect(navigate).not.toHaveBeenCalled();
  });
});

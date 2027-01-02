import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfileCard from "./ProfileCard";
import { usePdfCapture } from "../stores/pdfCapture";
import { repo, user } from "../test/fixtures";

const mockProfile = {
  user: user({ login: "octocat", name: "The Octocat", public_repos: 1 }),
  repos: [repo({ name: "hello-world" })],
  reposTruncated: false,
};

vi.mock("../hooks/useGithubProfile", () => ({
  useGithubProfile: () => ({
    data: mockProfile,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("../hooks/useExportableAvatarSrc", () => ({
  useExportableAvatarSrc: (src: string) => ({ src, exportReady: true }),
}));

vi.mock("./Highlights", () => ({ default: () => <div>Highlights panel</div> }));
vi.mock("./LanguageChart", () => ({ default: () => <div>Language chart panel</div> }));
vi.mock("./RepoAuditPanel", () => ({ default: () => <div>Repo audit panel</div> }));
vi.mock("./RepoList", () => ({ default: () => <div>Repo list panel</div> }));
vi.mock("./ContributionGraph", () => ({ default: () => <div>Contribution graph panel</div> }));
vi.mock("./CollaborationPanel", () => ({ default: () => <div>Collaboration panel</div> }));
vi.mock("./ActivityFeed", () => ({ default: () => <div>Activity feed panel</div> }));
vi.mock("./TimelineChart", () => ({ default: () => <div>Timeline chart panel</div> }));
vi.mock("./ScoreBadge", () => ({ default: ({ score }: { score: number }) => <div>Score {score}</div> }));
vi.mock("./AnimatedValue", () => ({ default: ({ value }: { value: string }) => <>{value}</> }));

describe("ProfileCard tabs", () => {
  afterEach(() => {
    act(() => {
      usePdfCapture.getState().setCapturing(false);
    });
  });

  it("renders accessible tabs and shows only the Overview panel by default", () => {
    render(<ProfileCard username="octocat" />);

    const tablist = screen.getByRole("tablist", { name: "Profile analysis sections" });
    expect(tablist).toBeInTheDocument();

    const overview = screen.getByRole("tab", { name: "Overview" });
    const repos = screen.getByRole("tab", { name: "Repositories" });
    const activity = screen.getByRole("tab", { name: "Activity" });

    expect(overview).toHaveAttribute("aria-selected", "true");
    expect(overview).toHaveAttribute("tabindex", "0");
    expect(repos).toHaveAttribute("aria-selected", "false");
    expect(repos).toHaveAttribute("tabindex", "-1");
    expect(activity).toHaveAttribute("aria-selected", "false");
    expect(activity).toHaveAttribute("tabindex", "-1");

    expect(document.getElementById(overview.getAttribute("aria-controls")!)).not.toHaveAttribute("hidden");
    expect(document.getElementById(repos.getAttribute("aria-controls")!)).toHaveAttribute("hidden");
    expect(document.getElementById(activity.getAttribute("aria-controls")!)).toHaveAttribute("hidden");
  });

  it("places each section in its corresponding tab panel", () => {
    render(<ProfileCard username="octocat" activeTab="repos" />);

    const overviewPanel = document.getElementById("profile-panel-overview")!;
    const reposPanel = document.getElementById("profile-panel-repos")!;
    const activityPanel = document.getElementById("profile-panel-activity")!;

    expect(overviewPanel).toHaveTextContent("Highlights panel");
    expect(overviewPanel).toHaveTextContent("Language chart panel");
    expect(reposPanel).toHaveTextContent("Repo audit panel");
    expect(reposPanel).toHaveTextContent("Repo list panel");
    expect(activityPanel).toHaveTextContent("Contribution graph panel");
    expect(activityPanel).toHaveTextContent("Timeline chart panel");

    expect(overviewPanel).toHaveAttribute("hidden");
    expect(reposPanel).not.toHaveAttribute("hidden");
    expect(activityPanel).toHaveAttribute("hidden");
  });

  it("supports click and arrow-key navigation with wrap-around, Home, and End", async () => {
    const userEvt = userEvent.setup();
    const onTabChange = vi.fn();
    render(<ProfileCard username="octocat" activeTab="overview" onTabChange={onTabChange} />);

    const overview = screen.getByRole("tab", { name: "Overview" });
    const repos = screen.getByRole("tab", { name: "Repositories" });
    const activity = screen.getByRole("tab", { name: "Activity" });

    await userEvt.click(repos);
    expect(onTabChange).toHaveBeenLastCalledWith("repos");

    overview.focus();
    await userEvt.keyboard("{ArrowRight}");
    expect(onTabChange).toHaveBeenLastCalledWith("repos");
    expect(repos).toHaveFocus();

    await userEvt.keyboard("{ArrowLeft}");
    expect(onTabChange).toHaveBeenLastCalledWith("overview");
    expect(overview).toHaveFocus();

    await userEvt.keyboard("{ArrowLeft}");
    expect(onTabChange).toHaveBeenLastCalledWith("activity");
    expect(activity).toHaveFocus();

    await userEvt.keyboard("{ArrowRight}");
    expect(onTabChange).toHaveBeenLastCalledWith("overview");
    expect(overview).toHaveFocus();

    await userEvt.keyboard("{End}");
    expect(onTabChange).toHaveBeenLastCalledWith("activity");
    expect(activity).toHaveFocus();

    await userEvt.keyboard("{Home}");
    expect(onTabChange).toHaveBeenLastCalledWith("overview");
    expect(overview).toHaveFocus();
  });

  it("reveals all tab panels while capturing a PDF", () => {
    render(<ProfileCard username="octocat" activeTab="overview" />);

    act(() => {
      usePdfCapture.getState().setCapturing(true);
    });

    expect(document.getElementById("profile-panel-overview")).not.toHaveAttribute("hidden");
    expect(document.getElementById("profile-panel-repos")).not.toHaveAttribute("hidden");
    expect(document.getElementById("profile-panel-activity")).not.toHaveAttribute("hidden");
  });
});

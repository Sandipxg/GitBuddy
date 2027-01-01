import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useRecents } from "../stores/recents";
import ComparisonView from "./ComparisonView";

vi.mock("../hooks/useGithubProfile", () => ({ useGithubProfile: vi.fn() }));
vi.mock("../components/ComparisonMetrics", () => ({
  default: ({ onExportReady }: { onExportReady: (ready: boolean) => void }) => (
    <button type="button" onClick={() => onExportReady(true)}>Finish rendering metrics</button>
  ),
}));
vi.mock("../components/ExportPdfButton", () => ({
  default: ({ disabled }: { disabled: boolean }) => (
    <button type="button" disabled={disabled}>Download PDF</button>
  ),
}));

type ProfileQuery = ReturnType<typeof useGithubProfile>;
const loading = { data: undefined, isPending: true, isError: false };
const failed = { data: undefined, isPending: false, isError: true };
const loaded = (login: string) => ({
  data: { user: { login }, repos: [], reposTruncated: false },
  isPending: false,
  isError: false,
});

function mockProfiles(first: object, second: object) {
  vi.mocked(useGithubProfile).mockImplementation((username) => {
    const state = username === "alice" ? first : username === "bob" ? second : loading;
    return state as ProfileQuery;
  });
}

const initialRecents = useRecents.getInitialState();

beforeEach(() => {
  mockProfiles(loading, loading);
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  useRecents.setState(initialRecents, true);
  localStorage.removeItem("gpa-recents");
  window.history.replaceState(null, "", "/");
  document.title = "";
  vi.unstubAllGlobals();
});

describe("ComparisonView", () => {
  it("shows recent comparisons and hides share and export controls without usernames", () => {
    useRecents.getState().addComparison("Octocat", "Hubot");
    render(<ComparisonView first={null} second={null} />);

    expect(document.title).toBe("Compare · GitBuddy");
    expect(screen.getByRole("button", { name: "Octocat vs Hubot" })).toBeInTheDocument();
    for (const name of ["Share", "JSON", "CSV", "Download PDF"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("shows share and export controls for a pair and enables PDF after metrics are ready", async () => {
    render(<ComparisonView first="alice" second="bob" />);

    expect(document.title).toBe("alice vs bob · GitBuddy");
    for (const name of ["Share", "JSON", "CSV"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    const pdf = screen.getByRole("button", { name: "Download PDF" });
    expect(pdf).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Finish rendering metrics" }));
    expect(pdf).toBeEnabled();
  });

  it.each([["loading", loading], ["failed", failed]])(
    "records canonical logins once after the second profile finishes %s",
    (_status, incomplete) => {
      const addComparison = vi.fn();
      useRecents.setState({ addComparison });
      mockProfiles(loaded("Alice"), incomplete);

      const { rerender } = render(<ComparisonView first="alice" second="bob" />);
      expect(addComparison).not.toHaveBeenCalled();

      mockProfiles(loaded("Alice"), loaded("Bob"));
      rerender(<ComparisonView first="alice" second="bob" />);
      expect(addComparison).toHaveBeenCalledWith("Alice", "Bob");

      mockProfiles(loaded("Alice"), loaded("Bob"));
      rerender(<ComparisonView first="alice" second="bob" />);
      expect(addComparison).toHaveBeenCalledTimes(1);
    },
  );

  it("navigates to the selected usernames when the search form is submitted", async () => {
    render(<ComparisonView first={null} second={null} />);

    await userEvent.type(screen.getByRole("textbox", { name: "Developer 1" }), "alice");
    await userEvent.type(screen.getByRole("textbox", { name: "Developer 2" }), "bob");
    await userEvent.click(screen.getByRole("button", { name: "Compare profiles" }));

    expect(window.location.pathname).toBe("/compare/alice/bob");
  });
});

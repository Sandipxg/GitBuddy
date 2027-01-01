
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { CopyMarkdownButton } from "./Contributions";
import type { ContributionsData } from "../lib/types";

const mockData: ContributionsData = {
  login: "octocat",
  totalMerged: 1,
  openCount: 0,
  prs: [
    {
      id: 1,
      number: 42,
      title: "Fix documentation",
      html_url: "https://github.com/example/repo/pull/42",
      repo: "example/repo",
      labels: [],
      created_at: "2026-10-10T10:00:00Z",
      merged_at: "2026-10-12T10:00:00Z",
      association: "CONTRIBUTOR",
    },
  ],
  repos: {},
  fetchedAt: Date.now(),
};



describe("CopyMarkdownButton", () => {
  const writeText = vi.fn();

  beforeEach(() => {
    writeText.mockReset();
    writeText.mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows Copied when copying succeeds", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window.navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<CopyMarkdownButton data={mockData} />);

    await user.click(
      screen.getByRole("button", { name: /Copy as Markdown/i }),
    );

    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Open-source contributions (@octocat)"),
    );
  });

  it("shows Copy failed when copying fails", async () => {
    const user = userEvent.setup();
    writeText.mockRejectedValueOnce(new Error("Clipboard unavailable"));
    Object.defineProperty(window.navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<CopyMarkdownButton data={mockData} />);

    await user.click(
      screen.getByRole("button", { name: /Copy as Markdown/i }),
    );

    expect(await screen.findByText("Copy failed")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledTimes(1);
  });
});

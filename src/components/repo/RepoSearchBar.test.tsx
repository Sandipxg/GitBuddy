import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RepoSearchBar from "./RepoSearchBar";

describe("RepoSearchBar", () => {
  it("accepts owner/repo and calls onSearch with owner and repo", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<RepoSearchBar onSearch={onSearch} />);

    await user.type(screen.getByLabelText("GitHub repository"), "vercel/next.js{Enter}");
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith("vercel", "next.js");
  });

  it("normalizes a github.com repository URL before calling onSearch", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<RepoSearchBar onSearch={onSearch} />);

    await user.type(
      screen.getByLabelText("GitHub repository"),
      "https://github.com/vercel/next.js{Enter}",
    );
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith("vercel", "next.js");
  });

  it("shows an error and marks the input aria-invalid for invalid input", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<RepoSearchBar onSearch={onSearch} />);

    const input = screen.getByLabelText("GitHub repository");
    await user.type(input, "not-a-repo{Enter}");

    expect(onSearch).not.toHaveBeenCalled();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "repo-search-error");
    expect(screen.getByRole("alert")).toHaveTextContent(/owner\/repo/);

    // Editing clears the error state until the next submission.
    await user.type(input, "/ok");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("focuses on '/' globally, but not when typing in another input or textarea", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <RepoSearchBar onSearch={() => {}} />
        <input aria-label="Other input" />
        <textarea aria-label="Other textarea" />
      </div>,
    );

    const repoInput = screen.getByLabelText("GitHub repository");
    const otherInput = screen.getByLabelText("Other input");
    const otherTextarea = screen.getByLabelText("Other textarea");

    await user.keyboard("/");
    expect(repoInput).toHaveFocus();

    await user.click(otherInput);
    await user.keyboard("/");
    expect(otherInput).toHaveFocus();
    expect(otherInput).toHaveValue("/");
    expect(repoInput).not.toHaveFocus();

    await user.click(otherTextarea);
    await user.keyboard("/");
    expect(otherTextarea).toHaveFocus();
    expect(otherTextarea).toHaveValue("/");
    expect(repoInput).not.toHaveFocus();
  });

  it("removes the window keydown listener on unmount", () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    const { unmount } = render(<RepoSearchBar onSearch={() => {}} />);
    const keydownCall = addSpy.mock.calls.find(([event]) => event === "keydown");
    expect(keydownCall).toBeDefined();
    const handler = keydownCall?.[1];

    unmount();
    expect(removeSpy).toHaveBeenCalledWith("keydown", handler);

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });
});

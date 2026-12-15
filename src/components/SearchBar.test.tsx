import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SearchBar from "./SearchBar";

describe("SearchBar", () => {
  it("normalizes profile URLs before searching", async () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);
    await userEvent.type(screen.getByLabelText("GitHub username"), "https://github.com/octocat{Enter}");
    expect(onSearch).toHaveBeenCalledWith("octocat");
  });

  it("shows an error for invalid usernames", async () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);
    await userEvent.type(screen.getByLabelText("GitHub username"), "not a user{Enter}");
    expect(onSearch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/doesn't look like/);
  });

  it("focuses on '/'", async () => {
    render(<SearchBar onSearch={() => {}} />);
    await userEvent.keyboard("/");
    expect(screen.getByLabelText("GitHub username")).toHaveFocus();
  });
});

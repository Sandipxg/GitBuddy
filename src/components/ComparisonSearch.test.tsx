import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ComparisonSearch from "./ComparisonSearch";
import { parseRepoRef } from "../lib/github";

describe("ComparisonSearch", () => {
  it("submits once with normalized values for two valid usernames", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<ComparisonSearch onSearch={onSearch} />);

    await user.type(screen.getByLabelText("Developer 1"), "https://github.com/gaearon");
    await user.type(screen.getByLabelText("Developer 2"), "sindresorhus");
    await user.click(screen.getByRole("button", { name: "Compare profiles" }));

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith({ first: "gaearon", second: "sindresorhus" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the invalid message naming the bad input and does not submit", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<ComparisonSearch onSearch={onSearch} />);

    await user.type(screen.getByLabelText("Developer 1"), "gaearon");
    await user.type(screen.getByLabelText("Developer 2"), "not a user");
    await user.click(screen.getByRole("button", { name: "Compare profiles" }));

    expect(onSearch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(`"not a user" doesn't look like a GitHub username.`);
  });

  it("shows the same-value message and does not submit when both fields resolve to the same developer", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<ComparisonSearch onSearch={onSearch} />);

    await user.type(screen.getByLabelText("Developer 1"), "octocat");
    await user.type(screen.getByLabelText("Developer 2"), "Octocat");
    await user.click(screen.getByRole("button", { name: "Compare profiles" }));

    expect(onSearch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Pick two different developers to compare.");
  });

  it("swaps the two input values when clicking the swap button", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<ComparisonSearch initialFirst="gaearon" initialSecond="sindresorhus" onSearch={onSearch} />);

    const first = screen.getByLabelText("Developer 1");
    const second = screen.getByLabelText("Developer 2");

    await user.click(screen.getByRole("button", { name: "Swap the two values" }));

    expect(first).toHaveValue("sindresorhus");
    expect(second).toHaveValue("gaearon");

    await user.click(screen.getByRole("button", { name: "Compare profiles" }));
    expect(onSearch).toHaveBeenCalledWith({ first: "sindresorhus", second: "gaearon" });
  });

  it("supports custom parse and messages as used by repository comparison", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const parseRepo = (input: string) => {
      const ref = parseRepoRef(input);
      return ref ? `${ref.owner}/${ref.repo}` : null;
    };

    render(
      <ComparisonSearch
        parse={parseRepo}
        labels={["Repository 1", "Repository 2"]}
        placeholders={["owner/repo", "owner/repo"]}
        submitLabel="Compare repos"
        invalidMessage={`"{value}" isn't an owner/repo name or repository URL.`}
        sameMessage="Pick two different repositories to compare."
        onSearch={onSearch}
      />,
    );

    const repo1 = screen.getByLabelText("Repository 1");
    const repo2 = screen.getByLabelText("Repository 2");
    const submit = screen.getByRole("button", { name: "Compare repos" });

    await user.type(repo1, "bad-repo");
    await user.type(repo2, "vitejs/vite");
    await user.click(submit);
    expect(onSearch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(`"bad-repo" isn't an owner/repo name or repository URL.`);

    await user.clear(repo1);
    await user.type(repo1, "https://github.com/vitejs/vite");
    await user.click(submit);
    expect(onSearch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Pick two different repositories to compare.");

    await user.clear(repo2);
    await user.type(repo2, "webpack/webpack");
    await user.click(submit);
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith({ first: "vitejs/vite", second: "webpack/webpack" });
  });
});

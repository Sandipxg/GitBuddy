import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RepoList from "./RepoList";
import { repo } from "../test/fixtures";

const repos = [
  repo({ name: "alpha", language: "Go", stargazers_count: 5 }),
  repo({ name: "beta", language: "TypeScript", stargazers_count: 50, topics: ["cli"] }),
  repo({ name: "gamma-fork", language: "Go", fork: true, stargazers_count: 1 }),
];

const names = () => screen.getAllByRole("article").map((a) => within(a).getAllByRole("link")[0].textContent);

describe("RepoList", () => {
  it("sorts by stars by default", () => {
    render(<RepoList repos={repos} />);
    expect(names()).toEqual(["beta", "alpha", "gamma-fork"]);
  });

  it("links original, non-archived repos to Repo Buddy", () => {
    render(<RepoList repos={repos} />);
    const links = screen.getAllByRole("link", { name: /repo buddy/i });
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute("href")).toMatch(/^\/repo\/[^/]+\/beta$/);
  });

  it("filters by language, forks and topic search", async () => {
    render(<RepoList repos={repos} />);
    await userEvent.selectOptions(screen.getByLabelText("Filter by language"), "Go");
    expect(names()).toEqual(["alpha", "gamma-fork"]);
    await userEvent.click(screen.getByLabelText("Hide forks"));
    expect(names()).toEqual(["alpha"]);
    await userEvent.selectOptions(screen.getByLabelText("Filter by language"), "all");
    await userEvent.type(screen.getByLabelText("Search repositories"), "cli");
    expect(names()).toEqual(["beta"]);
  });
});

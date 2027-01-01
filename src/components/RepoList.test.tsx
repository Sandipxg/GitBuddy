import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePdfCapture } from "../stores/pdfCapture";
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

describe("RepoList after Show more", () => {
  const open = async (count: number) => {
    render(<RepoList repos={Array.from({ length: count }, (_, i) => repo({ name: `repo-${i}`, stargazers_count: count - i }))} />);
    await userEvent.click(screen.getByRole("button", { name: /show more/i }));
  };

  beforeEach(() => {
    // jsdom has no layout, so every card gets the same height here.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 0, height: 170 } as DOMRect);
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  });

  afterEach(() => {
    act(() => usePdfCapture.setState({ capturing: false }));
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows all of a short list and moves focus to the first new repository", async () => {
    await open(40);
    expect(names()).toHaveLength(40);
    expect(screen.getByRole("link", { name: "repo-6" })).toHaveFocus();
  });

  it("keeps only the rows near the window of a long list in the DOM", async () => {
    await open(300);
    expect(names().length).toBeLessThan(30);
    expect(names().slice(0, 7)).toEqual(["repo-0", "repo-1", "repo-2", "repo-3", "repo-4", "repo-5", "repo-6"]);
    expect(names().at(-1)).toBe("repo-299");
    expect(screen.getByRole("link", { name: "repo-6" })).toHaveFocus();
  });

  it("renders all of a long list for the PDF export and for printing", async () => {
    await open(300);
    act(() => usePdfCapture.getState().setCapturing(true));
    expect(names()).toHaveLength(300);
    act(() => usePdfCapture.getState().setCapturing(false));
    expect(names().length).toBeLessThan(30);

    act(() => void window.dispatchEvent(new Event("beforeprint")));
    expect(names()).toHaveLength(300);
    act(() => void window.dispatchEvent(new Event("afterprint")));
    expect(names().length).toBeLessThan(30);
  });
});

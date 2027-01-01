import { fetchWatchlist, newIssues, watchBatches } from "./watchlist";
import { buildPath, parseRoute } from "./router";
import type { DiscoverIssue } from "./types";

const watch = { fullName: "Org/Project", since: Date.parse("2026-11-01T01:00:00Z") };
function issue(repo: string, offset: number): DiscoverIssue {
  return {
    repo, id: 1, number: 1, title: "Fix", html_url: "", labels: [], comments: 0,
    created_at: new Date(watch.since + offset).toISOString(),
  };
}

it("only counts later issues for this repository, ignoring case", () => {
  const fresh = issue("org/project", 1);
  expect(newIssues(watch, [issue("Org/Project", -1), issue("Org/Project", 0),
    issue("Other/Project", 1), fresh])).toEqual([fresh]);
});

it("batches searches and splits long repository lists", () => {
  const watches = Array.from({ length: 6 }, (_, i) => ({ ...watch, fullName: "org/project" + i }));
  expect(watchBatches(watches).map((b) => b.length)).toEqual([5, 1]);
  expect(watchBatches([])).toEqual([]);
});

it("fetches both repos in one query and follows the next page", async () => {
  const urls: string[] = [];
  const data = await fetchWatchlist([watch, { ...watch, fullName: "org/other" }], {
    fetchImpl: async (input) => {
      urls.push(String(input));
      return Response.json({ total_count: 101, items: Array.from({ length: urls.length === 1 ? 100 : 1 },
        (_, i) => ({ ...issue("org/project", 1), id: urls.length * 100 + i,
          repository_url: "https://api.github.com/repos/org/project" })) });
    },
  });
  expect(data.issues).toHaveLength(101);
  expect(urls).toHaveLength(2);
  expect(new URL(urls[0]).searchParams.get("q")).toContain("repo:Org/Project repo:org/other");
  expect(new URL(urls[1]).searchParams.get("page")).toBe("2");
});

it("round trips the watchlist route", () => {
  expect(buildPath(parseRoute("/watchlist"))).toBe("/watchlist");
});

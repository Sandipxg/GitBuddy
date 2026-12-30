import {
  buildComparisonCsv,
  buildComparisonExport,
  COMPARE_METRICS,
  compareValues,
  comparisonExportFilename,
  escapeCsvCell,
  tally,
  winner,
} from "./compare";
import { repo, user } from "../test/fixtures";

describe("compare", () => {
  const a = { user: user({ login: "a", followers: 10, public_repos: 2 }), repos: [repo({ stargazers_count: 5 }), repo({ fork: true })], reposTruncated: false };
  const b = { user: user({ login: "b", followers: 1, public_repos: 1 }), repos: [repo({ stargazers_count: 1 })], reposTruncated: false };

  it("computes values with the shared score formula", () => {
    const v = compareValues(a);
    expect(v.stars).toBe(5);
    expect(v.original_repos).toBe(1);
    // stars 5×2 + forks 0 + followers 10 + original 1×3
    expect(v.score).toBe(23);
  });

  it("picks winners and tallies", () => {
    expect(winner(2, 1)).toBe("first");
    expect(winner(1, 2)).toBe("second");
    expect(winner(1, 1)).toBe("tie");
    const t = tally(compareValues(a), compareValues(b));
    expect(t.first).toBeGreaterThan(t.second);
    expect(t.first + t.second + t.tie).toBe(9);
  });

  it("escapes CSV cells with commas, quotes, and newlines", () => {
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell("a, b")).toBe('"a, b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('a, "b"\nc')).toBe('"a, ""b""\nc"');
  });

  it("builds a comparison CSV with headers, values, winners, and ties", () => {
    const csv = buildComparisonCsv(a, b);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("metric,a,b,winner");
    expect(lines).toHaveLength(1 + COMPARE_METRICS.length);
    expect(lines).toContain("Stars,5,1,a");
    expect(lines).toContain("Developer score,23,6,a");
    expect(lines).toContain("Gists,0,0,Tie");
    expect(lines).toContain("Following,0,0,");

    const diffFollowingA = { ...a, user: user({ login: "a", followers: 10, following: 99, public_repos: 2 }) };
    const diffCsv = buildComparisonCsv(diffFollowingA, b);
    expect(diffCsv.split("\n")).toContain("Following,99,0,");
  });

  it("escapes commas and quotes in usernames inside CSV", () => {
    const trickyA = { ...a, user: user({ login: 'dev, "one"', followers: 10, public_repos: 2 }) };
    const csv = buildComparisonCsv(trickyA, b);
    const lines = csv.split("\n");
    expect(lines[0]).toBe('metric,"dev, ""one""",b,winner');
    expect(lines).toContain('Stars,5,1,"dev, ""one"""');
  });

  it("builds structured JSON export and dated filenames", () => {
    const exported = buildComparisonExport(a, b, "2026-12-27T00:00:00.000Z");
    expect(exported.generatedAt).toBe("2026-12-27T00:00:00.000Z");
    expect(exported.developers.first.login).toBe("a");
    expect(exported.developers.second.login).toBe("b");
    expect(exported.overallWinner).toBe("a");
    expect(exported.metrics).toHaveLength(COMPARE_METRICS.length);
    expect(exported.metrics.find((m) => m.key === "score")).toEqual({
      key: "score",
      label: "Developer score",
      first: 23,
      second: 6,
      winner: "a",
    });
    expect(exported.metrics.find((m) => m.key === "following")?.winner).toBeNull();

    const date = new Date("2026-12-27T12:34:56Z");
    expect(comparisonExportFilename("gaearon", "yyx990803", "csv", date)).toBe(
      "github-comparison-gaearon-vs-yyx990803-2026-12-27.csv"
    );
    expect(comparisonExportFilename("gaearon", "yyx990803", "json", date)).toBe(
      "github-comparison-gaearon-vs-yyx990803-2026-12-27.json"
    );
  });
});

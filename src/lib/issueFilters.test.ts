import { DEFAULT_ISSUE_FILTERS, difficultyOf, issueFilterQualifiers, issueSortParams, ISSUE_PRESETS, sameFilters } from "./issueFilters";

const NOW = Date.parse("2026-06-01T00:00:00Z");

describe("issue filters", () => {
  it("adds nothing by default", () => {
    expect(issueFilterQualifiers(DEFAULT_ISSUE_FILTERS, NOW)).toBe("");
  });

  it("builds qualifiers for the fresh-easy preset", () => {
    const q = issueFilterQualifiers(ISSUE_PRESETS[0].filters, NOW);
    expect(q).toMatch(/^label:"good first issue",/);
    expect(q).toContain("created:>=2026-05-02");
    expect(q).toContain("comments:<=2");
    expect(q).toMatch(/-linked:pr$/);
  });

  it("uses comments:0 for untouched issues", () => {
    expect(issueFilterQualifiers({ ...DEFAULT_ISSUE_FILTERS, maxComments: 0 }, NOW)).toBe("comments:0");
  });

  it("sorts fewest comments first", () => {
    expect(issueSortParams("comments")).toEqual({ sort: "comments", order: "asc" });
    expect(issueSortParams("created")).toEqual({ sort: "created", order: "desc" });
  });

  it.each([
    [["good first issue"], "easy"],
    [["Level 1", "bug"], "easy"],
    [["difficulty: hard"], "hard"],
    [["help wanted"], "medium"],
    [["level:intermediate"], "medium"],
    [["bug"], null],
  ])("difficultyOf(%j) = %s", (labels, expected) => expect(difficultyOf(labels)).toBe(expected));

  it("compares filter sets", () => {
    expect(sameFilters(DEFAULT_ISSUE_FILTERS, { ...DEFAULT_ISSUE_FILTERS })).toBe(true);
    expect(sameFilters(DEFAULT_ISSUE_FILTERS, ISSUE_PRESETS[0].filters)).toBe(false);
  });
});

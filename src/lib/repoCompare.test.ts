import { cellText, compareRows, recommend, rowWinner, type CompareRow, type RepoSide } from "./repoCompare";
import type { Assessment } from "./repoBuddy";

function side(score: number, beginnerOpen: number, extra: Partial<{ last: number; merge: number; stars: number }> = {}): RepoSide {
  const assessment = {
    score,
    verdict: { id: "good", title: "", summary: "" },
    checks: [{ id: "onboarding", label: "", status: "good", points: 14, max: 20, detail: "" }],
    warnings: [],
    activity: { daysSinceLastCommit: extra.last ?? 1, commits30d: 5, commits90d: 20, commits90dCapped: false, activeAuthors90d: 4, weekly: [] },
    pulls: { sample: 10, merged: 6, mergeRate: extra.merge ?? 0.6, medianMergeDays: 2, outsideMerged: 2, outsideContributors: 1 },
    issues: { sample: 10, beginner: [], beginnerOpen: Array.from({ length: beginnerOpen }), helpWanted: 0, unansweredRate: null },
  } as unknown as Assessment;
  return {
    assessment,
    data: { repo: { stargazers_count: extra.stars ?? 100, size: 1000 }, contributors: [] } as unknown as RepoSide["data"],
  };
}

describe("repo compare", () => {
  it("picks winners per row, honouring direction", () => {
    const row = (first: number | null, second: number | null, better: CompareRow["better"]): CompareRow => ({ id: "x", label: "x", first, second, better, format: String });
    expect(rowWinner(row(3, 1, "higher"))).toBe("first");
    expect(rowWinner(row(3, 1, "lower"))).toBe("second");
    expect(rowWinner(row(3, 3, "higher"))).toBeNull();
    expect(rowWinner(row(null, 3, "higher"))).toBeNull();
    expect(rowWinner(row(1, 9, "none"))).toBeNull();
  });

  it("recommends the clearly higher beginner score with reasons", () => {
    const rec = recommend(compareRows(side(80, 6), side(50, 1)));
    expect(rec.winner).toBe("first");
    expect(rec.reasons[0]).toBe("a higher beginner score (80/100 vs 50/100)");
    expect(rec.reasons[1]).toMatch(/^more unclaimed beginner issues \(6 vs 1\)/);
  });

  it("falls back to the row tally when scores are close", () => {
    const rec = recommend(compareRows(side(70, 1, { last: 30, merge: 0.3 }), side(72, 4)));
    expect(rec.winner).toBe("second");
  });

  it("reports a tie when everything matches", () => {
    expect(recommend(compareRows(side(60, 2), side(60, 2))).winner).toBe("tie");
  });

  it("shows 100+ for capped commit samples", () => {
    const capped = side(60, 2);
    capped.assessment.activity.commits90dCapped = true;
    capped.assessment.activity.commits90d = 100;
    const row = compareRows(capped, side(60, 2)).find((r) => r.id === "commits")!;
    expect(cellText(row, "first")).toBe("100+");
    expect(cellText(row, "second")).toBe("20");
  });

  it("does not count context-only rows like stars", () => {
    const rec = recommend(compareRows(side(60, 2, { stars: 1 }), side(60, 2, { stars: 99999 })));
    expect(rec.tally).toEqual({ first: 0, second: 0 });
  });
});

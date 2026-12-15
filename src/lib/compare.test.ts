import { compareValues, tally, winner } from "./compare";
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
});

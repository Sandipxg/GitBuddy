import { contributionsMarkdown, creditGroups, prCredits, summarize } from "./contributions";
import type { ContributionPR, ContributionsData } from "./types";

let id = 0;
const pr = (repo: string, created: string, labels: string[] = [], merged = created): ContributionPR => ({
  id: ++id,
  number: id,
  title: `Fix [thing] ${id}`,
  html_url: `https://github.com/${repo}/pull/${id}`,
  repo,
  labels,
  created_at: created,
  merged_at: merged,
  association: "CONTRIBUTOR",
});

describe("prCredits", () => {
  it("credits Hacktoberfest only for October PRs with the label or topic", () => {
    expect(prCredits(pr("a/b", "2025-10-05T00:00:00Z", ["hacktoberfest-accepted"])).map((c) => c.key)).toEqual(["hacktoberfest-2025"]);
    expect(prCredits(pr("a/b", "2025-11-05T00:00:00Z", ["hacktoberfest-accepted"]))).toEqual([]);
    const meta = { full_name: "a/b", html_url: "", description: null, owner_avatar: "", language: null, topics: ["hacktoberfest"], stargazers_count: 1 };
    expect(prCredits(pr("a/b", "2024-10-20T00:00:00Z"), meta).map((c) => c.label)).toEqual(["Hacktoberfest 2024"]);
  });

  it("reads the GSSoC year from labels, falling back to the merge year", () => {
    expect(prCredits(pr("x/y", "2024-06-01T00:00:00Z", ["GSSoC'24", "level1"])).map((c) => c.key)).toEqual(["gssoc-2024"]);
    expect(prCredits(pr("x/y", "2025-08-01T00:00:00Z", ["gssoc25"])).map((c) => c.label)).toEqual(["GSSoC 2025"]);
    expect(prCredits(pr("x/y", "2023-07-01T00:00:00Z", ["gssoc"])).map((c) => c.key)).toEqual(["gssoc-2023"]);
  });

  it("prefers a dated GSSoC label over a generic one regardless of order", () => {
    for (const labels of [["gssoc", "GSSoC'25"], ["GSSoC'25", "gssoc"]]) {
      const contribution = pr("x/y", "2025-12-30T00:00:00Z", labels, "2026-01-03T00:00:00Z");
      expect(prCredits(contribution).map((c) => c.key)).toEqual(["gssoc-2025"]);
    }
  });

  it("falls back to the topic year when no GSSoC label gives a year", () => {
    const meta = { full_name: "x/y", html_url: "", description: null, owner_avatar: "", language: null, topics: ["gssoc-2024"], stargazers_count: 1 };
    expect(prCredits(pr("x/y", "2026-01-03T00:00:00Z", ["gssoc"]), meta).map((c) => c.key)).toEqual(["gssoc-2024"]);
  });

  it("credits foundations by organization", () => {
    expect(prCredits(pr("kubernetes/website", "2025-01-01T00:00:00Z")).map((c) => c.key)).toEqual(["cncf"]);
    expect(prCredits(pr("apache/airflow", "2025-10-03T00:00:00Z", ["hacktoberfest"])).map((c) => c.key)).toEqual(["hacktoberfest-2025", "apache"]);
    expect(prCredits(pr("someone/app", "2025-01-01T00:00:00Z"))).toEqual([]);
  });
});

describe("summaries", () => {
  const data: ContributionsData = {
    login: "me",
    totalMerged: 120,
    openCount: 2,
    prs: [
      pr("kubernetes/website", "2026-05-10T00:00:00Z"),
      pr("kubernetes/website", "2026-04-02T00:00:00Z"),
      pr("x/y", "2025-10-04T00:00:00Z", ["hacktoberfest-accepted", "gssoc24"]),
    ],
    repos: {
      "kubernetes/website": { full_name: "kubernetes/website", html_url: "", description: null, owner_avatar: "", language: "HTML", topics: [], stargazers_count: 5000 },
    },
    fetchedAt: 0,
  };

  it("groups credits by program", () => {
    expect(creditGroups(data).map((g) => [g.key, g.count])).toEqual([
      ["cncf", 2],
      ["hacktoberfest-2025", 1],
      ["gssoc-2024", 1],
    ]);
  });

  it("summarizes repos, orgs, dates, months and languages", () => {
    const s = summarize(data, Date.parse("2026-06-15T00:00:00Z"));
    expect(s.repos.map((r) => [r.repo, r.count])).toEqual([
      ["kubernetes/website", 2],
      ["x/y", 1],
    ]);
    expect(s.orgs).toBe(2);
    expect(s.firstMerged).toBe("2025-10-04T00:00:00Z");
    expect(s.monthly).toHaveLength(12);
    expect(s.monthly.reduce((n, m) => n + m.prs, 0)).toBe(3);
    expect(s.monthly[11].prs).toBe(0);
    expect(s.monthly[10].prs).toBe(1);
    expect(s.languages).toEqual([{ name: "HTML", count: 2 }]);
  });

  it("renders CV markdown", () => {
    const md = contributionsMarkdown(data);
    expect(md).toContain("## Open-source contributions (@me)");
    expect(md).toContain("- **[kubernetes/website](https://github.com/kubernetes/website)** (★ 5,000): 2 merged PRs");
    expect(md).toContain("Programs: CNCF (2 PRs)");
    expect(md).not.toMatch(/Fix \[thing/);
    expect(md).toContain("_3 most recent of 120 merged pull requests._");
  });
});

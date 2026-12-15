import { findProgram, orgProgramScope, programIssueQuery, programRepoQuery, programsForRepo, PROGRAMS } from "./programs";

const NOW = Date.parse("2026-06-01T00:00:00Z");

describe("programs", () => {
  it("has unique ids and complete entries", () => {
    expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length);
    for (const p of PROGRAMS) {
      expect(p.links.length).toBeGreaterThan(0);
      expect(p.repoScope).toMatch(/^(topic|org):/);
      expect(p.issueScope).toMatch(/label:/);
    }
    expect(findProgram("cncf")?.short).toBe("CNCF");
    expect(findProgram("nope")).toBeUndefined();
  });

  it("builds repo and issue queries", () => {
    expect(programRepoQuery("topic:gssoc", NOW)).toBe("topic:gssoc archived:false pushed:>=2025-12-03");
    expect(programIssueQuery("label:gssoc")).toBe("is:issue is:open no:assignee archived:false label:gssoc");
    const org = orgProgramScope("freeCodeCamp");
    expect(org.repoScope).toBe("org:freeCodeCamp");
    expect(org.issueScope).toContain('"good first issue"');
    expect(org.issueScope).toMatch(/org:freeCodeCamp$/);
  });

  it("detects the programs a repo belongs to", () => {
    expect(programsForRepo("kubernetes/kubernetes", []).map((p) => p.id)).toEqual(["cncf"]);
    expect(programsForRepo("someone/app", ["gssoc24", "hacktoberfest"]).map((p) => p.id)).toEqual(["gssoc", "hacktoberfest"]);
    expect(programsForRepo("Apache/airflow", []).map((p) => p.id)).toEqual(["apache"]);
    // Past GSoC participation alone doesn't claim current membership.
    expect(programsForRepo("sympy/sympy", []).map((p) => p.id)).toEqual([]);
    expect(programsForRepo("sympy/sympy", ["gsoc"]).map((p) => p.id)).toEqual(["gsoc"]);
  });
});

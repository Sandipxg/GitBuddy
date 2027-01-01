import { BEGINNER_LABELS, findProgram, orgProgramScope, programIssueQuery, programRepoQuery, programsForRepo, PROGRAMS } from "./programs";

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
    expect(findProgram("lfx-mentorship")?.short).toBe("LFX");
    expect(findProgram("outreachy")?.short).toBe("Outreachy");
    expect(findProgram("mlh-fellowship")?.short).toBe("MLH");
    expect(findProgram("nope")).toBeUndefined();
    // SWoC is the current program, so it comes first.
    expect(PROGRAMS[0]).toMatchObject({ id: "swoc", short: "SWoC" });
    expect(findProgram("swoc")?.issueScope).toContain("SWoC27");
    expect(findProgram("gssoc")?.issueScope).toContain("gssoc26");
  });

  it("describes Season of KDE with its GitHub scopes and official links", () => {
    expect(findProgram("season-of-kde")).toMatchObject({
      id: "season-of-kde",
      kind: "Program",
      repoScope: "org:KDE",
      issueScope: `label:${BEGINNER_LABELS} org:KDE`,
      links: [
        { label: "Official site", url: "https://season.kde.org/" },
        { label: "Community", url: "https://community.kde.org/SoK" },
      ],
      note: "Some KDE projects track work through KDE's own GitLab or Bugzilla, so not every project or issue appears in GitHub searches.",
    });
  });

  it("builds repo and issue queries", () => {
    expect(programRepoQuery("topic:gssoc", NOW)).toBe("topic:gssoc archived:false pushed:>=2025-12-03");
    expect(programRepoQuery("topic:gssoc", NOW, 180, true)).toBe("topic:gssoc archived:false pushed:>=2025-12-03 good-first-issues:>=1");
    expect(programIssueQuery("label:gssoc", NOW)).toBe("is:issue is:open no:assignee archived:false updated:>=2025-12-03 label:gssoc");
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
    // LFX Mentorship, Outreachy, and MLH Fellowship require explicit evidence.
    expect(programsForRepo("someone/app", ["lfx-mentorship"]).map((p) => p.id)).toEqual(["lfx-mentorship"]);
    expect(programsForRepo("someone/app", ["outreachy"]).map((p) => p.id)).toEqual(["outreachy"]);
    expect(programsForRepo("someone/app", ["mlh-fellowship"]).map((p) => p.id)).toEqual(["mlh-fellowship"]);
    expect(programsForRepo("MLH-Fellowship/orientation-project", []).map((p) => p.id)).toEqual(["mlh-fellowship"]);
    expect(programsForRepo("KDE/kdenlive", []).map((p) => p.id)).toContain("season-of-kde");
    expect(programsForRepo("someone/unrelated", []).map((p) => p.id)).not.toContain("season-of-kde");
    expect(programsForRepo("someone/app", []).map((p) => p.id)).toEqual([]);
    expect(programsForRepo("someone/app", ["swoc27"]).map((p) => p.id)).toEqual(["swoc"]);
  });
});

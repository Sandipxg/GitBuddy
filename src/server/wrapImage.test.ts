import { parseSnapshot, renderWrapImage, toSnapshot, type WrapSnapshot } from "./wrapImage";
import { buildWrap, type WrapUserData } from "./wrapData";

const SNAP: WrapSnapshot = {
  login: "octocat",
  name: "The Octocat",
  avatarUrl: "https://avatars.githubusercontent.com/u/583231",
  year: 2026,
  partial: false,
  total: 1184,
  activeDays: 252,
  longestStreak: 16,
  prs: 64,
  reviews: 31,
  repos: 14,
  busiestMonth: 9,
  language: { name: "TypeScript", color: "#3178c6" },
  archetype: { id: "explorer", title: "The Open Source Explorer" },
};

describe("wrap snapshots", () => {
  it("round-trips through storage and rejects bad data", () => {
    expect(parseSnapshot(JSON.parse(JSON.stringify(SNAP)))).toEqual(SNAP);
    expect(parseSnapshot({ ...SNAP, total: -1 })).toBeNull();
    expect(parseSnapshot({ ...SNAP, archetype: { id: "hacker", title: "x" } })).toBeNull();
    expect(parseSnapshot({ ...SNAP, avatarUrl: "https://evil.example/a.png" })?.avatarUrl).toBeNull();
    expect(parseSnapshot({ ...SNAP, language: { name: "Go", color: "red;x" } })?.language).toEqual({ name: "Go", color: "#8b8b99" });
    expect(parseSnapshot(null)).toBeNull();
  });

  it("keeps only the summary of a wrap", () => {
    const user: WrapUserData = {
      login: "octocat",
      name: null,
      avatarUrl: "https://avatars.githubusercontent.com/u/1",
      createdAt: "2011-01-25T18:44:36Z",
      followers: { totalCount: 1 },
      contributionsCollection: {
        totalCommitContributions: 3,
        totalPullRequestContributions: 1,
        totalIssueContributions: 0,
        totalPullRequestReviewContributions: 2,
        totalRepositoriesWithContributedCommits: 1,
        restrictedContributionsCount: 0,
        contributionCalendar: { totalContributions: 6, weeks: [{ contributionDays: [{ date: "2026-05-04", contributionCount: 6 }] }] },
        commitContributionsByRepository: [],
        pullRequestContributions: { totalCount: 1, nodes: [] },
      },
      repositories: { nodes: [] },
    };
    const s = toSnapshot(buildWrap(user, 2026, new Date("2027-01-01T00:00:00Z")));
    expect(s).toMatchObject({ login: "octocat", year: 2026, total: 6, activeDays: 1, prs: 1, reviews: 2, busiestMonth: 4, language: null });
    expect(Object.keys(s)).not.toContain("days");
  });
});

describe("renderWrapImage", () => {
  it("shows the year as a fan of story pages with the numbers and developer type", () => {
    const svg = renderWrapImage(SNAP, { login: "octocat", year: 2026, avatar: null });
    expect(svg).toContain('width="1200" height="627"');
    for (const t of ["@octocat", "1,184", "16", "October", "Source Explorer", "GITHUB WRAP 2026", "11 pages", "BIG NUMBER", "ON FIRE", "THIS IS YOU", "Git<tspan", "Sign in with GitHub"]) expect(svg).toContain(t);
    expect(svg).not.toContain("vercel.app");
  });

  it("teases the wrap when nothing is saved, and escapes text", () => {
    const svg = renderWrapImage(null, { login: "a<b", year: 2025, avatar: null });
    expect(svg).toContain("???");
    expect(svg).toContain("10+ pages");
    expect(svg).toContain("@a&lt;b");
    expect(svg).not.toContain("a<b");
  });
});

import { profileMarkdown } from "./profileMarkdown";
import { repo } from "../test/fixtures";

describe("profileMarkdown", () => {
  const user = { login: "octocat", followers: 13 };

  it("includes the existing normalized score, tier and profile statistics", () => {
    const result = profileMarkdown({
      user,
      repos: [
        repo({
          name: "alpha",
          stargazers_count: 10,
          forks_count: 4,
          fork: false,
          language: "TypeScript",
          description: "Example project",
        }),
        repo({
          name: "forked",
          stargazers_count: 5,
          forks_count: 0,
          fork: true,
          language: "Python",
        }),
      ],
    });

    expect(result).toContain("## GitHub profile (@octocat)");
    expect(result).toContain("**Developer score:** 54 / 100");
    expect(result).toContain("**Tier:** GitHub Enthusiast");
    expect(result).toContain("**Stars:** 15");
    expect(result).toContain("**Followers:** 13");
    expect(result).toContain("**Original repositories:** 1");
    expect(result).toContain("Python: 50.0%");
    expect(result).toContain("TypeScript: 50.0%");
    expect(result).toContain("[alpha](<https://github.com/octocat/alpha>)");
    expect(result).toContain("Example project");
    expect(result).not.toContain("[forked]");
  });

  it("handles an empty profile without invalid values", () => {
    const result = profileMarkdown({
      user: { login: "new-user", followers: 0 },
      repos: [],
    });

    expect(result).toContain("**Developer score:** 0 / 100");
    expect(result).toContain("**Original repositories:** 0");
    expect(result).toContain("No detected languages.");
    expect(result).toContain("No original repositories.");
    expect(result).not.toMatch(/NaN|undefined|null/);
  });

  it("excludes forks and selects only the top three original repositories", () => {
    const repos = [
      repo({ name: "fourth", fork: false, stargazers_count: 1, forks_count: 0 }),
      repo({ name: "third", fork: false, stargazers_count: 5, forks_count: 0 }),
      repo({ name: "second", fork: false, stargazers_count: 8, forks_count: 1 }),
      repo({ name: "first", fork: false, stargazers_count: 10, forks_count: 2 }),
      repo({ name: "popular-fork", fork: true, stargazers_count: 1000, forks_count: 0 }),
    ];

    const result = profileMarkdown({ user, repos });

    expect(result.indexOf("[first]")).toBeLessThan(result.indexOf("[second]"));
    expect(result.indexOf("[second]")).toBeLessThan(result.indexOf("[third]"));
    expect(result).not.toContain("[fourth]");
    expect(result).not.toContain("[popular-fork]");
    expect(repos[0].name).toBe("fourth");
  });

  it("handles profiles containing only forked repositories", () => {
    const result = profileMarkdown({
      user,
      repos: [repo({ fork: true, language: "Python" })],
    });

    expect(result).toContain("**Original repositories:** 0");
    expect(result).toContain("No original repositories.");
    expect(result).toContain("Python: 100.0%");
  });

  it("omits missing or whitespace-only descriptions", () => {
    const result = profileMarkdown({
      user,
      repos: [
        repo({ name: "empty", fork: false, description: null, stargazers_count: 0 }),
        repo({ name: "blank", fork: false, description: "   ", stargazers_count: 0 }),
      ],
    });

    expect(result).toContain("[empty](<https://github.com/octocat/empty>) (0 stars)");
    expect(result).toContain("[blank](<https://github.com/octocat/blank>) (0 stars)");
    expect(result).not.toMatch(/undefined|null/);
  });

  it("escapes Markdown and HTML syntax and collapses multiline descriptions", () => {
    const result = profileMarkdown({
      user,
      repos: [
        repo({
          name: "my_repo",
          fork: false,
          language: "A|B",
          description: "[link](example)\n<script>**bold**</script>",
        }),
      ],
    });

    expect(result).toContain("[my\\_repo]");
    expect(result).toContain("A\\|B");
    expect(result).toContain("\\[link\\](example) \\<script\\>\\*\\*bold\\*\\*\\</script\\>");
    expect(result).not.toContain("<script>");
  });

  it("discloses truncated repository data", () => {
    const result = profileMarkdown({
      user,
      repos: [],
      reposTruncated: true,
    });

    expect(result).toContain("may be incomplete");
  });

  it("omits the truncation notice for complete profiles", () => {
    expect(profileMarkdown({
      user,
      repos: [],
      reposTruncated: false,
    })).not.toContain("may be incomplete");
  });
});

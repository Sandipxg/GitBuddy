import {
  computeTotals,
  getTier,
  languageStats,
  normalizedScore,
  scoreBreakdown,
  topRepositories,
} from "./analytics";
import type { GitHubRepo, GitHubUser } from "./types";

interface ProfileMarkdownInput {
  user: Pick<GitHubUser, "login" | "followers">;
  repos: readonly GitHubRepo[];
  reposTruncated?: boolean;
}

/** Keeps user-supplied values on one line and escapes Markdown syntax. */
function escapeInline(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_[\]<>|~&]/g, "\\$&");
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** Formats the existing profile analysis without recomputing its scoring rules. */
export function profileMarkdown(profile: ProfileMarkdownInput): string {
  const { user, repos } = profile;
  const totals = computeTotals(repos);
  const score = scoreBreakdown(user, repos).total;
  const languages = languageStats(repos).slice(0, 5);
  const top = topRepositories(repos.filter((repo) => !repo.fork), 3);

  const lines = [
    `## GitHub profile (@${escapeInline(user.login)})`,
    "",
    `- **Developer score:** ${normalizedScore(score)} / 100`,
    `- **Tier:** ${getTier(score).name}`,
    `- **Stars:** ${formatCount(totals.stars)}`,
    `- **Followers:** ${formatCount(user.followers || 0)}`,
    `- **Original repositories:** ${formatCount(totals.originalRepos)}`,
    "",
    "### Top languages (by repositories)",
    "",
  ];

  if (languages.length === 0) {
    lines.push("No detected languages.");
  } else {
    for (const language of languages) {
      lines.push(`- ${escapeInline(language.name)}: ${language.percentage.toFixed(1)}%`);
    }
  }

  lines.push("", "### Top original repositories", "");

  if (top.length === 0) {
    lines.push("No original repositories.");
  } else {
    for (const repo of top) {
      const url = `https://github.com/${encodeURIComponent(user.login)}/${encodeURIComponent(repo.name)}`;
      const description = escapeInline(repo.description ?? "");
      const details = description ? ` - ${description}` : "";

      lines.push(
        `- [${escapeInline(repo.name)}](<${url}>) (${formatCount(repo.stargazers_count || 0)} stars)${details}`,
      );
    }
  }

  if (profile.reposTruncated) {
    lines.push(
      "",
      "_Repository-based statistics and score reflect the fetched repositories and may be incomplete._",
    );
  }

  return lines.join("\n");
}

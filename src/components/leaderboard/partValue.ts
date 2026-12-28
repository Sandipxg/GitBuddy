import { formatNumber } from "../../lib/format";

const PART_UNITS: Record<string, string> = {
  Regularity: "active weeks",
  "Pull requests": "pull requests",
  Commits: "commits",
  Reviews: "reviews",
  Repositories: "repositories",
};

/** A Pulse part's value in words, e.g. "17 pull requests" or "12-day best streak". */
export function partValue(label: string, value: number): string {
  if (label === "Streak") return `${formatNumber(value)}-day best streak`;
  return `${formatNumber(value)} ${PART_UNITS[label] ?? ""}`.trim();
}

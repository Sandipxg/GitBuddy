import { normalizeUsername, parseRepoRef } from "./github";
import type { Route } from "./router";

/** Turns free text into a destination: owner/repo (or a repo URL) opens Repo Buddy, a username opens the analyzer. */
export function routeForQuery(input: string): Route | null {
  const repo = input.includes("/") ? parseRepoRef(input) : null;
  if (repo) return { name: "repo", ...repo };
  const user = normalizeUsername(input);
  return user ? { name: "analyze", username: user } : null;
}

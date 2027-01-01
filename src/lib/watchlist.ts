import { searchIssues, type RequestOptions } from "./github";
import { DIFFICULTY_LABELS } from "./issueFilters";
import type { DiscoverIssue } from "./types";

export interface Watch {
  fullName: string;
  since: number;
}

export function newIssues(watch: Watch, issues: DiscoverIssue[]) {
  return issues.filter((issue) =>
    issue.repo.toLowerCase() === watch.fullName.toLowerCase() && Date.parse(issue.created_at) > watch.since
  );
}

// Keep even the longest valid owner and repository names within GitHub's query budget.
export function watchBatches(watches: Watch[]): Watch[][] {
  const batches: Watch[][] = [];
  let group: Watch[] = [];
  let length = 0;
  for (const watch of watches) {
    const cost = watch.fullName.length + 6;
    if (group.length && (length + cost > 230 || group.length === 5)) {
      batches.push(group);
      group = [];
      length = 0;
    }
    group.push(watch);
    length += cost;
  }
  if (group.length) batches.push(group);
  return batches;
}

export async function fetchWatchlist(watches: Watch[], options: RequestOptions) {
  const issues = new Map<number, DiscoverIssue>();
  const incomplete: string[] = [];
  for (const group of watchBatches(watches)) {
    const repos = group.map(({ fullName }) => "repo:" + fullName).join(" ");
    const oldest = new Date(Math.min(...group.map((w) => w.since))).toISOString().split(".")[0];
    const query = `is:issue is:open label:${DIFFICULTY_LABELS.easy} created:>=${oldest}Z ${repos}`;
    // Search exposes at most 1000 matches. Never present a partial count as exact.
    for (let page = 1; page <= 10; page++) {
      const result = await searchIssues(query, options, { page, perPage: 100 });
      for (const issue of result.items) issues.set(issue.id, issue);
      if (result.incomplete || result.total > 1000) {
        incomplete.push(...group.map((w) => w.fullName));
      }
      if (page * 100 >= result.total || !result.items.length) break;
    }
  }
  return { issues: [...issues.values()], incomplete };
}

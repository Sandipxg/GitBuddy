import { formatDate } from "./format";
import type { GitHubEvent } from "./types";

export type ActivityKind = "push" | "pr" | "issue" | "release" | "star" | "fork" | "create" | "comment";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  summary: string;
  detail?: string;
  repo: string;
  url: string;
  createdAt: string;
}

export interface ActivityDay {
  date: string;
  label: string;
  items: ActivityItem[];
}

function capitalize(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1) : "";
}

/** GitHub's Events API no longer includes a pull request's html_url, so build the link from its number. */
function pullRequestUrl(repoUrl: string, pr: { number?: number; html_url?: string } | undefined): string {
  return pr?.html_url ?? (pr?.number ? `${repoUrl}/pull/${pr.number}` : repoUrl);
}

/** Converts a GitHub public event into a compact timeline item, or null for unsupported types. */
export function summarizeEvent(event: GitHubEvent): ActivityItem | null {
  const repo = event.repo.name;
  const repoUrl = `https://github.com/${repo}`;
  const payload = event.payload;
  const base = { id: event.id, repo, createdAt: event.created_at };

  switch (event.type) {
    case "PushEvent": {
      const count = payload?.size ?? payload?.commits?.length ?? 1;
      return {
        ...base,
        kind: "push",
        summary: `Pushed ${count} commit${count === 1 ? "" : "s"} to ${repo}`,
        url: repoUrl,
      };
    }
    case "PullRequestEvent": {
      const pr = payload?.pull_request;
      const action = payload?.action ?? "updated";
      const verb = action === "closed" && pr?.merged ? "Merged" : capitalize(action);
      const num = pr?.number ? ` #${pr.number}` : "";
      return {
        ...base,
        kind: "pr",
        summary: `${verb} PR${num} in ${repo}`,
        detail: pr?.title,
        url: pullRequestUrl(repoUrl, pr),
      };
    }
    case "IssuesEvent": {
      const issue = payload?.issue;
      const verb = capitalize(payload?.action ?? "updated");
      const num = issue?.number ? ` #${issue.number}` : "";
      return {
        ...base,
        kind: "issue",
        summary: `${verb} issue${num} in ${repo}`,
        detail: issue?.title,
        url: issue?.html_url ?? repoUrl,
      };
    }
    case "ReleaseEvent": {
      const rel = payload?.release;
      const tag = rel?.tag_name ? ` ${rel.tag_name}` : "";
      return {
        ...base,
        kind: "release",
        summary: `Released${tag} in ${repo}`,
        detail: rel?.name ?? undefined,
        url: rel?.html_url ?? repoUrl,
      };
    }
    case "WatchEvent":
      return { ...base, kind: "star", summary: `Starred ${repo}`, url: repoUrl };
    case "ForkEvent":
      return { ...base, kind: "fork", summary: `Forked ${repo}`, url: repoUrl };
    case "CreateEvent": {
      const refType = payload?.ref_type ?? "repository";
      const summary =
        refType === "repository"
          ? `Created repository ${repo}`
          : payload?.ref
            ? `Created ${refType} ${payload.ref} in ${repo}`
            : `Created ${refType} in ${repo}`;
      return { ...base, kind: "create", summary, url: repoUrl };
    }
    case "IssueCommentEvent": {
      const issue = payload?.issue;
      const num = issue?.number ? ` #${issue.number}` : "";
      return {
        ...base,
        kind: "comment",
        summary: `Commented on${num} in ${repo}`,
        detail: issue?.title,
        url: issue?.html_url ?? repoUrl,
      };
    }
    case "PullRequestReviewEvent":
    case "PullRequestReviewCommentEvent": {
      const pr = payload?.pull_request;
      const num = pr?.number ? ` #${pr.number}` : "";
      return {
        ...base,
        kind: "pr",
        summary: `Reviewed PR${num} in ${repo}`,
        detail: pr?.title,
        url: pullRequestUrl(repoUrl, pr),
      };
    }
    default:
      return null;
  }
}

/** Summarizes and groups events by UTC day (YYYY-MM-DD), preserving chronological order. */
export function groupEventsByDay(events: readonly GitHubEvent[]): ActivityDay[] {
  const days = new Map<string, ActivityItem[]>();
  for (const event of events) {
    const item = summarizeEvent(event);
    if (!item) continue;
    const date = item.createdAt.slice(0, 10);
    const list = days.get(date);
    if (list) list.push(item);
    else days.set(date, [item]);
  }
  return Array.from(days.entries()).map(([date, items]) => ({
    date,
    label: formatDate(`${date}T00:00:00Z`, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
    items,
  }));
}

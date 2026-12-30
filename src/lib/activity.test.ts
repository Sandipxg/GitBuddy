import { groupEventsByDay, summarizeEvent } from "./activity";
import type { GitHubEvent } from "./types";

function ev(overrides: Partial<GitHubEvent> & { type: string }): GitHubEvent {
  return {
    id: "1",
    repo: { name: "acme/app" },
    created_at: "2026-12-27T10:00:00Z",
    ...overrides,
  };
}

describe("summarizeEvent", () => {
  it("formats push events with singular and plural commit counts", () => {
    expect(summarizeEvent(ev({ type: "PushEvent", payload: { size: 3 } }))?.summary).toBe("Pushed 3 commits to acme/app");
    expect(summarizeEvent(ev({ type: "PushEvent", payload: { commits: [{ sha: "a" }] } }))?.summary).toBe("Pushed 1 commit to acme/app");
  });

  it("formats opened, merged, and closed pull requests", () => {
    const opened = summarizeEvent(
      ev({
        type: "PullRequestEvent",
        payload: { action: "opened", pull_request: { number: 12, title: "Fix bug", html_url: "https://github.com/acme/app/pull/12" } },
      }),
    );
    expect(opened?.summary).toBe("Opened PR #12 in acme/app");
    expect(opened?.detail).toBe("Fix bug");
    expect(opened?.url).toBe("https://github.com/acme/app/pull/12");

    const merged = summarizeEvent(
      ev({
        type: "PullRequestEvent",
        payload: { action: "closed", pull_request: { number: 12, merged: true } },
      }),
    );
    expect(merged?.summary).toBe("Merged PR #12 in acme/app");
  });

  it.each(["PullRequestEvent", "PullRequestReviewEvent", "PullRequestReviewCommentEvent"])(
    "links %s to the pull request when GitHub omits html_url",
    (type) => {
      const item = summarizeEvent(ev({ type, payload: { action: "created", pull_request: { number: 12 } } }));
      expect(item?.url).toBe("https://github.com/acme/app/pull/12");
    },
  );

  it("links to the repository when the pull request number is missing", () => {
    expect(summarizeEvent(ev({ type: "PullRequestEvent", payload: { action: "opened" } }))?.url).toBe("https://github.com/acme/app");
  });

  it("formats issues, releases, stars, forks, creates, comments, and reviews", () => {
    expect(summarizeEvent(ev({ type: "IssuesEvent", payload: { action: "opened", issue: { number: 5 } } }))?.summary).toBe(
      "Opened issue #5 in acme/app",
    );
    expect(summarizeEvent(ev({ type: "ReleaseEvent", payload: { release: { tag_name: "v1.2.0" } } }))?.summary).toBe(
      "Released v1.2.0 in acme/app",
    );
    expect(summarizeEvent(ev({ type: "WatchEvent" }))?.summary).toBe("Starred acme/app");
    expect(summarizeEvent(ev({ type: "ForkEvent" }))?.summary).toBe("Forked acme/app");
    expect(summarizeEvent(ev({ type: "CreateEvent", payload: { ref_type: "repository" } }))?.summary).toBe(
      "Created repository acme/app",
    );
    expect(summarizeEvent(ev({ type: "CreateEvent", payload: { ref_type: "branch", ref: "feat/ui" } }))?.summary).toBe(
      "Created branch feat/ui in acme/app",
    );
    expect(summarizeEvent(ev({ type: "IssueCommentEvent", payload: { issue: { number: 9 } } }))?.summary).toBe(
      "Commented on #9 in acme/app",
    );
    expect(summarizeEvent(ev({ type: "PullRequestReviewEvent", payload: { pull_request: { number: 4 } } }))?.summary).toBe(
      "Reviewed PR #4 in acme/app",
    );
  });

  it("returns null for unsupported event types", () => {
    expect(summarizeEvent(ev({ type: "MemberEvent" }))).toBeNull();
  });
});

describe("groupEventsByDay", () => {
  it("groups supported events by day and skips unsupported ones", () => {
    const events: GitHubEvent[] = [
      ev({ id: "1", type: "WatchEvent", created_at: "2026-12-27T12:00:00Z" }),
      ev({ id: "2", type: "PushEvent", created_at: "2026-12-27T09:00:00Z", payload: { size: 2 } }),
      ev({ id: "3", type: "MemberEvent", created_at: "2026-12-27T08:00:00Z" }),
      ev({ id: "4", type: "ForkEvent", created_at: "2026-12-26T15:00:00Z" }),
    ];
    const grouped = groupEventsByDay(events);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].date).toBe("2026-12-27");
    expect(grouped[0].label).toContain("27");
    expect(grouped[0].label).toContain("2026");
    expect(grouped[0].items.map((i) => i.id)).toEqual(["1", "2"]);
    expect(grouped[1].date).toBe("2026-12-26");
    expect(grouped[1].label).toContain("26");
    expect(grouped[1].label).toContain("2026");
    expect(grouped[1].items.map((i) => i.id)).toEqual(["4"]);
  });
});

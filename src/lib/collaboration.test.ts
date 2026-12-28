import { formatDays, summarizeCollaboration } from "./collaboration";
import type { CollaborationData, WorkItem, WorkSet } from "./types";

const NOW = Date.parse("2026-12-15T12:00:00Z");

const item = (overrides: Partial<WorkItem> = {}): WorkItem => ({
  repo: "acme/proj",
  created_at: "2026-12-01T00:00:00Z",
  closed_at: null,
  outcome: "open",
  ...overrides,
});
const set = (overrides: Partial<WorkSet> = {}): WorkSet => ({ total: 0, open: 0, done: 0, items: [], ...overrides });
const data = (overrides: Partial<CollaborationData> = {}): CollaborationData => ({
  login: "octocat",
  pulls: set(),
  issues: set(),
  reviewed: 0,
  incomplete: false,
  fetchedAt: NOW,
  ...overrides,
});

describe("summarizeCollaboration", () => {
  it("leaves open items out of the success rate", () => {
    const { pulls } = summarizeCollaboration(data({ pulls: set({ total: 10, open: 2, done: 6 }) }), NOW);
    expect(pulls).toMatchObject({ dropped: 2, successRate: 75 });
  });

  it("has no rates or times when nothing is closed", () => {
    const s = summarizeCollaboration(data({ pulls: set({ total: 1, open: 1, items: [item()] }) }), NOW);
    expect(s.pulls).toMatchObject({ successRate: null, medianDays: null });
    expect(s.issues.successRate).toBeNull();
  });

  it("never reports a negative count when separate searches disagree", () => {
    const { pulls } = summarizeCollaboration(data({ pulls: set({ total: 10, open: 3, done: 8 }) }), NOW);
    expect(pulls.dropped).toBe(0);
    expect(pulls.successRate).toBe(100);
  });

  it("takes the median time from finished items only", () => {
    const items = [
      item({ outcome: "done", closed_at: "2026-12-02T00:00:00Z" }),
      item({ outcome: "done", closed_at: "2026-12-04T00:00:00Z" }),
      item({ outcome: "done", closed_at: "2026-12-11T00:00:00Z" }),
      item({ outcome: "dropped", closed_at: "2026-12-14T00:00:00Z" }),
    ];
    expect(summarizeCollaboration(data({ issues: set({ total: 4, done: 3, items }) }), NOW).issues.medianDays).toBe(3);
  });

  it("counts outside projects without case or prefix mix-ups", () => {
    const items = ["Octocat/mine", "octocat-labs/tool", "Acme/Proj", "acme/proj"].map((repo) => item({ repo }));
    const s = summarizeCollaboration(data({ pulls: set({ total: 4, open: 4, items }) }), NOW);
    expect(s.projects).toBe(2);
    expect(s.outsideShare).toBe(75);
  });

  it("groups pull requests into 12 UTC months by outcome", () => {
    const items = [
      item({ outcome: "done", created_at: "2026-12-01T00:00:00Z" }),
      item({ created_at: "2026-11-30T23:59:59Z" }),
      item({ outcome: "dropped", created_at: "2026-01-01T00:00:00Z" }),
      item({ created_at: "2025-12-31T23:59:59Z" }),
    ];
    const { monthly } = summarizeCollaboration(data({ pulls: set({ total: 4, open: 2, done: 1, items }) }), NOW);
    expect(monthly.map((m) => m.key)).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`));
    expect(monthly[11]).toMatchObject({ merged: 1, open: 0, closed: 0 });
    expect(monthly[10]).toMatchObject({ merged: 0, open: 1, closed: 0 });
    expect(monthly[0]).toMatchObject({ merged: 0, open: 0, closed: 1 });
  });

  it("drops months a truncated sample doesn't fully cover", () => {
    const items = [item(), item({ created_at: "2026-11-20T00:00:00Z" }), item({ created_at: "2026-10-20T00:00:00Z" })];
    const s = summarizeCollaboration(data({ pulls: set({ total: 500, open: 500, items }) }), NOW);
    expect(s.pulls).toMatchObject({ sampledFrom: 3 });
    expect(s.monthly.map((m) => m.key)).toEqual(["2026-11", "2026-12"]);
  });

  it("has no trend when the sample fully covers fewer than two months", () => {
    const items = [item(), item({ created_at: "2026-11-20T00:00:00Z" })];
    expect(summarizeCollaboration(data({ pulls: set({ total: 500, open: 500, items }) }), NOW).monthly).toEqual([]);
  });

  it("has no trend when nothing was opened in the last 12 months", () => {
    const items = [item({ created_at: "2020-01-01T00:00:00Z" })];
    const s = summarizeCollaboration(data({ pulls: set({ total: 1, open: 1, items }) }), NOW);
    expect(s.monthly).toEqual([]);
    expect(s.pulls.sampledFrom).toBeNull();
  });

  it("is empty only when a finished search found nothing", () => {
    expect(summarizeCollaboration(data(), NOW).empty).toBe(true);
    expect(summarizeCollaboration(data({ reviewed: 1 }), NOW).empty).toBe(false);
    expect(summarizeCollaboration(data({ incomplete: true }), NOW)).toMatchObject({ empty: false, incomplete: true });
  });
});

describe("formatDays", () => {
  it.each([
    [0, "under an hour"],
    [1 / 24, "1 hour"],
    [0.5, "12 hours"],
    [23.6 / 24, "1 day"],
    [3.2, "3 days"],
    [1200, "1,200 days"],
  ])("%d → %s", (days, expected) => {
    expect(formatDays(days)).toBe(expected);
  });
});

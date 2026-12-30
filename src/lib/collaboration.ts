import { median } from "./stats";
import type { CollaborationData, WorkSet } from "./types";

const DAY_MS = 86_400_000;
const MONTHS = 12;
const MIN_MONTHS = 2;

export interface OutcomeStats {
  total: number;
  open: number;
  done: number;
  dropped: number;
  successRate: number | null;
  medianDays: number | null;
  /** Size of the sample behind times, projects and months. Null when it covers everything. */
  sampledFrom: number | null;
}

export interface CollaborationMonth {
  key: string;
  label: string;
  merged: number;
  open: number;
  closed: number;
}

export interface CollaborationSummary {
  pulls: OutcomeStats;
  issues: OutcomeStats;
  reviewed: number | null;
  projects: number;
  outsideShare: number | null;
  monthly: CollaborationMonth[];
  empty: boolean;
  incomplete: boolean;
}

const isSampled = (set: WorkSet) => set.items.length < set.total;

function outcomeStats(set: WorkSet): OutcomeStats {
  // The counts come from separate searches, so they can disagree by an item or two.
  const dropped = Math.max(0, set.total - set.open - set.done);
  const settled = set.done + dropped;
  const days = set.items
    .filter((i) => i.outcome === "done" && i.closed_at)
    .map((i) => Math.max(0, Date.parse(i.closed_at!) - Date.parse(i.created_at)) / DAY_MS);
  return {
    total: set.total,
    open: set.open,
    done: set.done,
    dropped,
    successRate: settled > 0 ? (set.done / settled) * 100 : null,
    medianDays: median(days),
    sampledFrom: isSampled(set) ? set.items.length : null,
  };
}

function monthlyPulls(set: WorkSet, now: number): CollaborationMonth[] {
  const today = new Date(now);
  const months = Array.from({ length: MONTHS }, (_, i): CollaborationMonth => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (MONTHS - 1 - i), 1));
    return {
      key: d.toISOString().slice(0, 7),
      label: d.toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" }),
      merged: 0,
      open: 0,
      closed: 0,
    };
  });
  const byKey = new Map(months.map((m) => [m.key, m]));
  for (const item of set.items) {
    const month = byKey.get(item.created_at.slice(0, 7));
    if (!month) continue;
    if (item.outcome === "done") month.merged += 1;
    else if (item.outcome === "open") month.open += 1;
    else month.closed += 1;
  }

  let covered = months;
  if (isSampled(set)) {
    // The sample stops partway through its oldest month, so that month would show too few PRs.
    const oldest = set.items.reduce((min, i) => (i.created_at < min ? i.created_at : min), today.toISOString()).slice(0, 7);
    covered = months.filter((m) => m.key > oldest);
  }
  const hasPulls = covered.some((m) => m.merged + m.open + m.closed > 0);
  return hasPulls && covered.length >= MIN_MONTHS ? covered : [];
}

export function summarizeCollaboration(data: CollaborationData, now: number = Date.now()): CollaborationSummary {
  const own = `${data.login.toLowerCase()}/`;
  const outside = data.pulls.items.map((i) => i.repo.toLowerCase()).filter((repo) => !repo.startsWith(own));
  return {
    pulls: outcomeStats(data.pulls),
    issues: outcomeStats(data.issues),
    reviewed: data.reviewed,
    projects: new Set(outside).size,
    outsideShare: data.pulls.items.length > 0 ? (outside.length / data.pulls.items.length) * 100 : null,
    monthly: monthlyPulls(data.pulls, now),
    empty: !data.incomplete && data.pulls.total + data.issues.total + (data.reviewed ?? 0) === 0,
    incomplete: data.incomplete,
  };
}

export function formatDays(days: number): string {
  const hours = days * 24;
  if (hours < 1) return "under an hour";
  const [n, unit] = Math.round(hours) < 24 ? [Math.round(hours), "hour"] : [Math.round(days), "day"];
  return `${n.toLocaleString("en")} ${unit}${n === 1 ? "" : "s"}`;
}

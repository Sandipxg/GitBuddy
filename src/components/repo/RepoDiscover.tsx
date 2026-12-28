import { useMemo, useState } from "react";
import ErrorState from "../ErrorState";
import Skeleton from "../Skeleton";
import { useRepoSearch } from "../../hooks/useRepoInsights";
import {
  buildDiscoverQuery,
  DEFAULT_DISCOVER,
  DISCOVER_LANGUAGES,
  DISCOVER_SIGNALS,
  MIN_ISSUE_OPTIONS,
  STAR_RANGES,
  type DiscoverFilters,
} from "../../lib/repoBuddy";
import { formatNumber } from "../../lib/format";
import RepoResultCard from "./RepoResultCard";

const ACTIVE_OPTIONS = [
  { days: 7, label: "Past week" },
  { days: 30, label: "Past month" },
  { days: 90, label: "Past 3 months" },
  { days: 180, label: "Past 6 months" },
  { days: 365, label: "Past year" },
];

/** "with at least 3 open good first issues", "tagged first-timers-only", or "" for Any. */
function describeSignal(f: DiscoverFilters): string {
  const s = DISCOVER_SIGNALS.find((x) => x.value === f.signal);
  if (!s || s.value === "any") return "";
  if (s.counted) return `with at least ${f.minIssues} open ${s.value === "good-first-issues" ? "good first" : "help wanted"} issue${f.minIssues === 1 ? "" : "s"}`;
  return `tagged ${s.value}`;
}

/** Finds active open-source projects with issues set aside for newcomers. */
export default function RepoDiscover() {
  const [draft, setDraft] = useState<DiscoverFilters>(DEFAULT_DISCOVER);
  const [applied, setApplied] = useState<DiscoverFilters>(DEFAULT_DISCOVER);
  // Build the query once per applied filter set, so the date doesn't change the cache key on every render.
  const query = useMemo(() => buildDiscoverQuery(applied), [applied]);
  const { data, error, isPending, isFetching, refetch } = useRepoSearch(query, applied.sort);

  const set = <K extends keyof DiscoverFilters>(key: K, value: DiscoverFilters[K]) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <section className="repo-discover" aria-labelledby="discover-title">
      <div className="repo-discover__head">
        <div>
          <h2 id="discover-title">Find a project to contribute to</h2>
          <p>
            Active repositories{describeSignal(applied) && <> <em>{describeSignal(applied)}</em></>}. Open one to get its beginner report.
          </p>
        </div>
      </div>

      <form
        className="repo-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(draft);
        }}
      >
        <label>
          <span>Language</span>
          <select value={draft.language} onChange={(e) => set("language", e.target.value)}>
            <option value="">Any language</option>
            {DISCOVER_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Topic</span>
          <input value={draft.topic} placeholder="e.g. react, cli, games" onChange={(e) => set("topic", e.target.value)} />
        </label>
        <label>
          <span>Project size</span>
          <select value={draft.stars} onChange={(e) => set("stars", e.target.value)}>
            {STAR_RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Beginner signal</span>
          <select value={draft.signal} onChange={(e) => set("signal", e.target.value as DiscoverFilters["signal"])}>
            {DISCOVER_SIGNALS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>At least</span>
          <select
            value={draft.minIssues}
            disabled={!DISCOVER_SIGNALS.find((s) => s.value === draft.signal)?.counted}
            title="Only for the good first issue and help wanted labels; the other signals are repository topics"
            onChange={(e) => set("minIssues", Number(e.target.value))}
          >
            {MIN_ISSUE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n} issue{n === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Last push</span>
          <select value={draft.activeWithinDays} onChange={(e) => set("activeWithinDays", Number(e.target.value))}>
            {ACTIVE_OPTIONS.map((o) => (
              <option key={o.days} value={o.days}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Sort by</span>
          <select value={draft.sort} onChange={(e) => set("sort", e.target.value as DiscoverFilters["sort"])}>
            <option value="stars">Most stars</option>
            <option value="forks">Most forks</option>
            <option value="help-wanted-issues">Most help-wanted issues</option>
            <option value="updated">Recently updated</option>
          </select>
        </label>
        <button type="submit">Search</button>
      </form>

      {error ? (
        <ErrorState error={error} subject="repository" onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="repo-results">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height="150px" style={{ borderRadius: "var(--radius-lg)" }} />
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <p className="empty-panel-message">No matching repositories. Try fewer stars, another language or a wider time window.</p>
      ) : data ? (
        <>
          <p className="repo-results__count" aria-live="polite">
            {isFetching ? "Searching…" : `${formatNumber(data.total)} repositories match · showing ${data.items.length}`}
          </p>
          <ul className={`repo-results${isFetching ? " is-stale" : ""}`}>
            {data.items.map((r) => (
              <RepoResultCard key={r.id} repo={r} />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

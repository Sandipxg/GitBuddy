import { useMemo, useState } from "react";
import ErrorState from "../ErrorState";
import Skeleton from "../Skeleton";
import { useRepoSearch } from "../../hooks/useRepoInsights";
import {
  buildDiscoverQuery,
  DEFAULT_DISCOVER,
  DISCOVER_LANGUAGES,
  DISCOVER_PRESETS,
  STAR_RANGES,
  type DiscoverFilters,
} from "../../lib/repoBuddy";
import { navigate } from "../../lib/router";
import { formatCompact, formatNumber, formatRelative } from "../../lib/format";
import { languageColor } from "../../lib/languageColors";

const ACTIVE_OPTIONS = [
  { days: 7, label: "Past week" },
  { days: 30, label: "Past month" },
  { days: 90, label: "Past 3 months" },
];

/** Finds active open-source projects with issues set aside for newcomers. */
export default function RepoDiscover() {
  const [draft, setDraft] = useState<DiscoverFilters>(DEFAULT_DISCOVER);
  const [applied, setApplied] = useState<DiscoverFilters>(DEFAULT_DISCOVER);
  // Build the query once per applied filter set, so the date doesn't change the cache key on every render.
  const query = useMemo(() => buildDiscoverQuery(applied), [applied]);
  const { data, error, isPending, isFetching, refetch } = useRepoSearch(query, applied.sort);

  const set = <K extends keyof DiscoverFilters>(key: K, value: DiscoverFilters[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const apply = (next: DiscoverFilters) => {
    setDraft(next);
    setApplied(next);
  };

  return (
    <section className="repo-discover" aria-labelledby="discover-title">
      <div className="repo-discover__head">
        <div>
          <h2 id="discover-title">Find a project to contribute to</h2>
          <p>
            Active repositories with at least three open <em>{applied.signal === "good-first-issues" ? "good first issues" : "help wanted issues"}</em>.
            Open one to get its beginner report.
          </p>
        </div>
      </div>

      <div className="repo-presets" role="group" aria-label="Quick picks">
        {DISCOVER_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="chip"
            onClick={() => apply({ ...DEFAULT_DISCOVER, ...p.filters, sort: applied.sort, stars: applied.stars })}
          >
            {p.label}
          </button>
        ))}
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
          <span>Issues labelled</span>
          <select value={draft.signal} onChange={(e) => set("signal", e.target.value as DiscoverFilters["signal"])}>
            <option value="good-first-issues">Good first issue</option>
            <option value="help-wanted-issues">Help wanted</option>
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
            {data.items.map((r) => {
              const [owner, repo] = r.full_name.split("/");
              return (
                <li key={r.id} className="repo-result">
                  <div className="repo-result__top">
                    <img src={r.owner.avatar_url} alt="" width={28} height={28} loading="lazy" referrerPolicy="no-referrer" />
                    <a href={r.html_url} target="_blank" rel="noreferrer" title="Open on GitHub">
                      {r.full_name}
                    </a>
                  </div>
                  <p>{r.description || "No description provided."}</p>
                  {r.topics.length > 0 && (
                    <div className="rb-topics">
                      {r.topics.map((t) => (
                        <span key={t} className="rb-topic">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="repo-result__meta">
                    {r.language && (
                      <span>
                        <span className="lang-dot" style={{ backgroundColor: languageColor(r.language) }} /> {r.language}
                      </span>
                    )}
                    <span>★ {formatCompact(r.stargazers_count)}</span>
                    <span>⑂ {formatCompact(r.forks_count)}</span>
                    {r.pushed_at && <span>updated {formatRelative(r.pushed_at)}</span>}
                  </div>
                  <button type="button" className="repo-result__cta" onClick={() => navigate({ name: "repo", owner, repo })}>
                    Check with Repo Buddy →
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </section>
  );
}

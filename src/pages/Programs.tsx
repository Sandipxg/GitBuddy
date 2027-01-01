import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import RepoResultCard from "../components/repo/RepoResultCard";
import { RelativeTime } from "../components/RelativeTime";
import { infiniteIssueSearchQueryKey, useInfiniteIssueSearch, useRepoSearch } from "../hooks/useRepoInsights";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { GitHubApiError, normalizeUsername, SEARCH_MAX_RESULTS } from "../lib/github";
import type { DiscoverIssue, DiscoverIssueResult } from "../lib/types";
import { useGithubToken } from "../stores/auth";
import {
  findProgram,
  orgProgramScope,
  programIssueQuery,
  programRepoQuery,
  PROGRAMS,
  type Program,
} from "../lib/programs";
import {
  DEFAULT_ISSUE_FILTERS,
  difficultyOf,
  issueFilterQualifiers,
  issueSortParams,
  ISSUE_PRESETS,
  sameFilters,
  type Difficulty,
  type IssueFilters,
  type IssueSort,
} from "../lib/issueFilters";
import { navigate } from "../lib/router";
import { formatNumber } from "../lib/format";

function OrgForm({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  const login = normalizeUsername(value);
  return (
    <form
      className="search-form"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (login) navigate({ name: "programs", id: null, org: login });
      }}
    >
      <div className="search-field">
        <svg className="search-field__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1m4 0h1M9 13h1m4 0h1M9 17h1m4 0h1" />
        </svg>
        <input
          aria-label="GitHub organization"
          placeholder="Any GitHub organization, e.g. kubernetes"
          value={value}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setValue(e.target.value)}
        />
      </div>
      <button type="submit" disabled={!login}>
        Browse
      </button>
    </form>
  );
}

const AGE_OPTIONS = [
  { days: 0, label: "Any time" },
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 3 months" },
  { days: 365, label: "Last year" },
];
const COMMENT_OPTIONS = [
  { max: -1, label: "Any" },
  { max: 0, label: "No comments" },
  { max: 2, label: "≤ 2 comments" },
  { max: 5, label: "≤ 5 comments" },
];
const DIFFICULTY_TEXT = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;
const DAY_MS = 86_400_000;

function IssueFilterBar({ filters, onChange }: { filters: IssueFilters; onChange: (f: IssueFilters) => void }) {
  const set = <K extends keyof IssueFilters>(key: K, value: IssueFilters[K]) => onChange({ ...filters, [key]: value });
  return (
    <div className="issue-filters">
      <div className="repo-presets" role="group" aria-label="Issue presets">
        {ISSUE_PRESETS.map((p) => {
          const active = sameFilters(filters, p.filters);
          return (
            <button
              key={p.id}
              type="button"
              className={`chip${active ? " chip--active" : ""}`}
              aria-pressed={active}
              title={p.hint}
              onClick={() => onChange(active ? DEFAULT_ISSUE_FILTERS : p.filters)}
            >
              {p.label}
            </button>
          );
        })}
        {!sameFilters(filters, DEFAULT_ISSUE_FILTERS) && (
          <button type="button" className="chip issue-filters__reset" onClick={() => onChange(DEFAULT_ISSUE_FILTERS)}>
            Reset
          </button>
        )}
      </div>
      <div className="issue-filters__row">
        <label>
          <span>Difficulty</span>
          <select value={filters.difficulty} onChange={(e) => set("difficulty", e.target.value as Difficulty)}>
            <option value="any">Any</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label>
          <span>Opened</span>
          <select value={filters.maxAgeDays} onChange={(e) => set("maxAgeDays", Number(e.target.value))}>
            {AGE_OPTIONS.map((o) => (
              <option key={o.days} value={o.days}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Comments</span>
          <select value={filters.maxComments} onChange={(e) => set("maxComments", Number(e.target.value))}>
            {COMMENT_OPTIONS.map((o) => (
              <option key={o.max} value={o.max}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Sort</span>
          <select value={filters.sort} onChange={(e) => set("sort", e.target.value as IssueSort)}>
            <option value="created">Newest</option>
            <option value="updated">Recently updated</option>
            <option value="comments">Fewest comments</option>
          </select>
        </label>
        <label className="issue-filters__toggle">
          <input type="checkbox" checked={filters.noLinkedPr} onChange={(e) => set("noLinkedPr", e.target.checked)} />
          No linked PR yet
        </label>
      </div>
    </div>
  );
}

function IssueList({ scopeQuery }: { scopeQuery: string }) {
  const [filters, setFilters] = useState<IssueFilters>(DEFAULT_ISSUE_FILTERS);
  const queryClient = useQueryClient();
  const hasToken = !!useGithubToken();
  // The "opened within" filter depends on today's date: build the query once per filter change.
  const query = useMemo(() => [scopeQuery, issueFilterQualifiers(filters)].filter(Boolean).join(" "), [scopeQuery, filters]);
  const queryKey = useMemo(
    () => infiniteIssueSearchQueryKey(query, filters.sort, hasToken),
    [query, filters.sort, hasToken],
  );
  const {
    data,
    error,
    isPending,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteIssueSearch(query, filters.sort);
  const { sort, order } = issueSortParams(filters.sort);
  const searchUrl = `https://github.com/search?type=issues&s=${sort}&o=${order}&q=${encodeURIComponent(query)}`;
  const [now, setNow] = useState(() => Date.now());

  const { issues, total } = useMemo(() => {
    if (!data) return { issues: [] as DiscoverIssue[], total: 0 };
    const seen = new Set<number>();
    const deduped: DiscoverIssue[] = [];
    for (const page of data.pages) {
      for (const issue of page.items) {
        if (seen.has(issue.id)) continue;
        seen.add(issue.id);
        deduped.push(issue);
      }
    }
    const latestTotal = data.pages[data.pages.length - 1]?.total ?? 0;
    return { issues: deduped, total: latestTotal };
  }, [data]);

  const rateLimitResetAt =
    error instanceof GitHubApiError && error.kind === "rate_limited" ? (error.rateLimit?.resetAt ?? null) : null;
  const isCoolingDown = rateLimitResetAt !== null && rateLimitResetAt > now;

  useEffect(() => {
    if (rateLimitResetAt === null) return;
    const delay = Math.max(0, rateLimitResetAt - Date.now());
    const id = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(id);
  }, [rateLimitResetAt]);

  // Cancel in-flight fetches and trim multi-page/errored cache entries back to page 1 when leaving
  // this query so returning to a previous filter or program starts cleanly at page 1.
  useEffect(() => {
    return () => {
      const state = queryClient.getQueryState<InfiniteData<DiscoverIssueResult, number>>(queryKey);
      if (!state?.data) return;
      void queryClient.cancelQueries({ queryKey, exact: true });
      if (state.data.pages.length > 1 || state.error) {
        queryClient.setQueryData<InfiniteData<DiscoverIssueResult, number>>(queryKey, {
          pages: state.data.pages.slice(0, 1),
          pageParams: state.data.pageParams.slice(0, 1),
        });
      }
    };
  }, [queryClient, queryKey]);

  const handleFilterChange = (nextFilters: IssueFilters) => {
    if (sameFilters(filters, nextFilters)) return;
    void queryClient.cancelQueries({ queryKey, exact: true });
    setFilters(nextFilters);
  };

  const handleRetryInitial = () => {
    if (rateLimitResetAt !== null && rateLimitResetAt > Date.now()) return;
    void refetch();
  };

  const handleLoadMore = () => {
    if (!hasNextPage || isFetchingNextPage) return;
    if (rateLimitResetAt !== null && rateLimitResetAt > Date.now()) return;
    void fetchNextPage({ cancelRefetch: false });
  };

  const reachedSearchCap = !hasNextPage && !isFetchNextPageError && total > SEARCH_MAX_RESULTS && issues.length > 0;
  const isBackgroundRefetch = isFetching && !isPending && !isFetchingNextPage;

  return (
    <section className="card-vignette repo-panel program-issues" aria-labelledby="program-issues-title">
      <div className="repo-panel__head">
        <div>
          <h3 id="program-issues-title">Open beginner issues</h3>
          <p className="repo-panel__sub" aria-live="polite">
            Unassigned issues
            {data ? ` · ${formatNumber(total)} match` : ""}
            {data && issues.length > 0 && total > issues.length ? ` · showing ${formatNumber(issues.length)}` : ""}
            {isBackgroundRefetch ? " · updating…" : ""}
          </p>
        </div>
        <a className="pdf-export-btn" href={searchUrl} target="_blank" rel="noreferrer">
          All on GitHub ↗
        </a>
      </div>
      <IssueFilterBar filters={filters} onChange={handleFilterChange} />
      {error && !data ? (
        <ErrorState error={error} subject="search" onRetry={handleRetryInitial} retryDisabled={isCoolingDown} />
      ) : isPending ? (
        <div className="repo-issues">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height="64px" style={{ borderRadius: "var(--radius)" }} />
          ))}
        </div>
      ) : issues.length === 0 ? (
        <p className="empty-panel-message">No open, unassigned issues updated in the last six months match these filters. Try any difficulty or a wider age range.</p>
      ) : (
        <>
          <ul className={`repo-issues${isBackgroundRefetch ? " is-stale" : ""}`}>
            {issues.map((i) => {
              const [owner, repo] = i.repo.split("/");
              const level = difficultyOf(i.labels);
              const fresh = now - new Date(i.created_at).getTime() <= 7 * DAY_MS;
              return (
                <li key={i.id}>
                  <a href={i.html_url} target="_blank" rel="noreferrer">
                    <span className="repo-issues__title">{i.title}</span>
                  </a>
                  <div className="repo-issues__meta">
                    <button type="button" className="program-issue__repo" onClick={() => navigate({ name: "repo", owner, repo })} title="Check this repo with Repo Buddy">
                      {i.repo} #{i.number}
                    </button>
                    {level && <span className={`issue-level issue-level--${level}`}>{DIFFICULTY_TEXT[level]}</span>}
                    {fresh && <span className="issue-flag issue-flag--fresh">New</span>}
                    {i.comments === 0 && <span className="issue-flag">No replies yet</span>}
                    {i.labels
                      .filter((l) => difficultyOf([l]) === null)
                      .slice(0, 2)
                      .map((l) => (
                        <span key={l} className="repo-label">
                          {l}
                        </span>
                      ))}
                    <span>opened <RelativeTime date={i.created_at} /></span>
                    <span>💬 {i.comments}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          {isFetchNextPageError && error && (
            <ErrorState error={error} subject="search" onRetry={handleLoadMore} retryDisabled={isCoolingDown} />
          )}
          {hasNextPage && !isFetchNextPageError && (
            <div className="program-more-row">
              <button
                type="button"
                className="pdf-export-btn program-more"
                disabled={isFetchingNextPage}
                aria-busy={isFetchingNextPage || undefined}
                onClick={handleLoadMore}
              >
                {isFetchingNextPage ? "Loading more…" : "Load more"}
              </button>
            </div>
          )}
          {reachedSearchCap && (
            <p className="program-more-note">
              GitHub Search shows up to {formatNumber(SEARCH_MAX_RESULTS)} results. Narrow the filters or use “All on GitHub ↗” to browse the rest.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function ProjectList({ query }: { query: string }) {
  const { data, error, isPending, refetch } = useRepoSearch(query, "stars");
  return (
    <section className="program-projects" aria-labelledby="program-projects-title">
      <h3 id="program-projects-title">
        Projects{data ? <small> · {formatNumber(data.total)} active repositories</small> : null}
      </h3>
      {error ? (
        <ErrorState error={error} subject="search" onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="repo-results">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} height="150px" style={{ borderRadius: "var(--radius-lg)" }} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <p className="empty-panel-message">No active repositories with open beginner issues right now. Check the issues above, or the official site.</p>
      ) : (
        <ul className="repo-results">
          {data.items.map((r) => (
            <RepoResultCard key={r.id} repo={r} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ProgramDetail({ program, org }: { program?: Program; org?: string }) {
  const scope = program ?? orgProgramScope(org!);
  // Freeze the date-dependent query per view so the cache key is stable across renders.
  const beginnerOnly = program?.beginnerReposOnly ?? false;
  // Date-dependent queries: freeze "now" per view so the cache key stays stable.
  const [now] = useState(() => Date.now());
  const repoQuery = useMemo(() => programRepoQuery(scope.repoScope, now, 180, beginnerOnly), [scope.repoScope, now, beginnerOnly]);
  const issueQuery = useMemo(() => programIssueQuery(scope.issueScope, now), [scope.issueScope, now]);
  const ProgramIcon = program?.icon;

  return (
    <div className="program-detail" style={program ? ({ "--program": program.color } as CSSProperties) : undefined}>
      <header className="card-vignette program-header">
        {program && ProgramIcon ? (
          <>
            <span className="program-header__icon" aria-hidden>
              <ProgramIcon size={28} />
            </span>
            <div className="program-header__body">
              <span className="program-kind">{program.kind}</span>
              <h2>{program.name}</h2>
              <p>{program.description}</p>
              <div className="program-links">
                {program.links.map((l) => (
                  <a key={l.url} className="pdf-export-btn" href={l.url} target="_blank" rel="noreferrer">
                    {l.label} ↗
                  </a>
                ))}
              </div>
              {program.note && <p className="program-note">ℹ {program.note}</p>}
            </div>
          </>
        ) : (
          <>
            <img className="program-header__avatar" src={`https://github.com/${org}.png?size=96`} alt="" width={56} height={56} referrerPolicy="no-referrer" />
            <div className="program-header__body">
              <span className="program-kind">Organization</span>
              <h2>{org}</h2>
              <p>Active repositories and open beginner issues from this GitHub organization.</p>
              <div className="program-links">
                <a className="pdf-export-btn" href={`https://github.com/${org}`} target="_blank" rel="noreferrer">
                  github.com/{org} ↗
                </a>
                <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "analyze", username: org! })}>
                  Analyze profile
                </button>
              </div>
            </div>
          </>
        )}
      </header>

      {program?.orgs && (
        <div className="program-orgs">
          <span>{program.orgsTitle ?? "Organizations"}</span>
          <div className="repo-presets">
            {program.orgs.map((o) => (
              <button key={o.login} type="button" className="chip" onClick={() => navigate({ name: "programs", id: null, org: o.login })}>
                <img src={`https://github.com/${o.login}.png?size=40`} alt="" width={18} height={18} referrerPolicy="no-referrer" />
                {o.name ?? o.login}
              </button>
            ))}
          </div>
        </div>
      )}

      <IssueList scopeQuery={issueQuery} />
      <ProjectList query={repoQuery} />
    </div>
  );
}

/** Browse open-source programs (GSoC, GSSoC, CNCF…) and any GitHub organization. */
export default function Programs({ id, org }: { id: string | null; org: string | null }) {
  const program = findProgram(id);
  const selected = program?.id ?? null;
  useDocumentTitle(program ? `${program.short} · Programs` : org ? `${org} · Programs` : "Open-source programs");

  return (
    <div className="dashboard programs">
      <section className={`hero${program || org ? " hero--compact" : ""}`}>
        <span className="eyebrow">Programs & organizations</span>
        <h1>Contribute through SWoC, GSoC, GSSoC, CNCF and more</h1>
        <p>
          Open beginner issues and active projects from open-source programs, foundations and any GitHub organization, each
          one a click away from its Repo Buddy report.
        </p>
        <OrgForm key={org ?? ""} initial={org ?? ""} />
        {!program && !org && (
          <div className="hero-pdf-row">
            <button type="button" className="chip chip--accent" onClick={() => navigate({ name: "contributions", username: null })}>
              🏅 Track your merged PRs and program credits →
            </button>
          </div>
        )}
      </section>

      <section className="content">
        {id && !program && <p className="empty-panel-message">Unknown program "{id}". Pick one below.</p>}
        <nav className={`program-grid${program || org ? " program-grid--compact" : ""}`} aria-label="Programs">
          {PROGRAMS.map((p) => {
            const Icon = p.icon;
            return (
              <a
                key={p.id}
                href={`/programs/${p.id}`}
                className={`program-card${selected === p.id ? " is-active" : ""}`}
                style={{ "--program": p.color } as CSSProperties}
                aria-current={selected === p.id ? "page" : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  navigate({ name: "programs", id: p.id, org: null });
                }}
              >
                <span className="program-card__icon" aria-hidden>
                  <Icon size={20} />
                </span>
                <span className="program-card__body">
                  <strong>{p.short}</strong>
                  <small>{p.kind}</small>
                  <span className="program-card__tagline">{p.tagline}</span>
                </span>
              </a>
            );
          })}
        </nav>

        {program ? (
          <ProgramDetail key={program.id} program={program} />
        ) : org ? (
          <ProgramDetail key={org} org={org} />
        ) : (
          <p className="programs-hint">
            Pick a program above, or type any organization (for example <code>freeCodeCamp</code>, <code>microsoft</code> or{" "}
            <code>openai</code>) to see its open beginner issues and active projects.
          </p>
        )}
      </section>
    </div>
  );
}

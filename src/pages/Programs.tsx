import { useMemo, useState, type CSSProperties } from "react";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import RepoResultCard from "../components/repo/RepoResultCard";
import { useIssueSearch, useRepoSearch } from "../hooks/useRepoInsights";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { normalizeUsername } from "../lib/github";
import {
  findProgram,
  orgProgramScope,
  programIssueQuery,
  programRepoQuery,
  PROGRAMS,
  type Program,
} from "../lib/programs";
import { BEGINNER_LABEL_RE } from "../lib/repoBuddy";
import { navigate } from "../lib/router";
import { formatNumber, formatRelative } from "../lib/format";

const ISSUES_SHOWN = 10;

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

function IssueList({ query, searchUrl }: { query: string; searchUrl: string }) {
  const { data, error, isPending, refetch } = useIssueSearch(query);
  const [showAll, setShowAll] = useState(false);

  return (
    <section className="card-vignette repo-panel program-issues" aria-labelledby="program-issues-title">
      <div className="repo-panel__head">
        <div>
          <h3 id="program-issues-title">Open beginner issues</h3>
          <p className="repo-panel__sub">
            Unassigned and newest first{data ? ` · ${formatNumber(data.total)} found` : ""}.
          </p>
        </div>
        <a className="pdf-export-btn" href={searchUrl} target="_blank" rel="noreferrer">
          All on GitHub ↗
        </a>
      </div>
      {error ? (
        <ErrorState error={error} subject="repository" onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="repo-issues">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height="64px" style={{ borderRadius: "var(--radius)" }} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <p className="empty-panel-message">No open, unassigned issues right now. Check the projects below instead.</p>
      ) : (
        <>
          <ul className="repo-issues">
            {(showAll ? data.items : data.items.slice(0, ISSUES_SHOWN)).map((i) => {
              const [owner, repo] = i.repo.split("/");
              return (
                <li key={i.id}>
                  <a href={i.html_url} target="_blank" rel="noreferrer">
                    <span className="repo-issues__title">{i.title}</span>
                  </a>
                  <div className="repo-issues__meta">
                    <button type="button" className="program-issue__repo" onClick={() => navigate({ name: "repo", owner, repo })} title="Check this repo with Repo Buddy">
                      {i.repo} #{i.number}
                    </button>
                    {i.labels.slice(0, 3).map((l) => (
                      <span key={l} className={`repo-label${BEGINNER_LABEL_RE.test(l) ? " repo-label--beginner" : ""}`}>
                        {l}
                      </span>
                    ))}
                    <span>opened {formatRelative(i.created_at)}</span>
                    <span>💬 {i.comments}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          {data.items.length > ISSUES_SHOWN && (
            <button type="button" className="pdf-export-btn program-more" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer" : `Show ${data.items.length - ISSUES_SHOWN} more`}
            </button>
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
        <ErrorState error={error} subject="repository" onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="repo-results">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} height="150px" style={{ borderRadius: "var(--radius-lg)" }} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <p className="empty-panel-message">No repositories pushed to in the last six months.</p>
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
  const repoQuery = useMemo(() => programRepoQuery(scope.repoScope), [scope.repoScope]);
  const issueQuery = programIssueQuery(scope.issueScope);
  const searchUrl = `https://github.com/search?type=issues&s=created&o=desc&q=${encodeURIComponent(issueQuery)}`;

  return (
    <div className="program-detail" style={program ? ({ "--program": program.color } as CSSProperties) : undefined}>
      <header className="card-vignette program-header">
        {program ? (
          <>
            <span className="program-header__icon" aria-hidden>
              {program.icon}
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

      <IssueList query={issueQuery} searchUrl={searchUrl} />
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
        <h1>Contribute through GSoC, GSSoC, CNCF and more</h1>
        <p>
          Open beginner issues and active projects from open-source programs, foundations and any GitHub organization, each
          one a click away from its Repo Buddy report.
        </p>
        <OrgForm key={org ?? ""} initial={org ?? ""} />
      </section>

      <section className="content">
        {id && !program && <p className="empty-panel-message">Unknown program "{id}". Pick one below.</p>}
        <nav className={`program-grid${program || org ? " program-grid--compact" : ""}`} aria-label="Programs">
          {PROGRAMS.map((p) => (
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
                {p.icon}
              </span>
              <span className="program-card__body">
                <strong>{p.short}</strong>
                <small>{p.kind}</small>
                <span className="program-card__tagline">{p.tagline}</span>
              </span>
            </a>
          ))}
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

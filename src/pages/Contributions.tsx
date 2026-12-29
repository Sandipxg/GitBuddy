import { AlertCircle, Award, Check, Copy } from "lucide-react";
import AnimatedValue from "../components/AnimatedValue";
import EmptyState from "../components/EmptyState";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ErrorState from "../components/ErrorState";
import SearchBar from "../components/SearchBar";
import ShareButton from "../components/ShareButton";
import { RelativeTime } from "../components/RelativeTime";
import Skeleton from "../components/Skeleton";
import { chartTooltipStyle } from "../components/chartStyles";
import { useContributions } from "../hooks/useRepoInsights";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { contributionsMarkdown, creditGroups, prCredits, summarize, type CreditGroup } from "../lib/contributions";
import { formatDate, formatNumber } from "../lib/format";
import { absoluteUrl, navigate } from "../lib/router";
import type { ContributionsData } from "../lib/types";

const PRS_SHOWN = 15;
const TOP_REPOS = 8;

export function CopyMarkdownButton({ data }: { data: ContributionsData }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(contributionsMarkdown(data));
      setState("copied");
    } catch {
      setState("failed");
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    timerRef.current = window.setTimeout(() => {
      setState("idle");
      timerRef.current = null;
    }, 2000);
  };

  return (
    <button
      type="button"
      className="pdf-export-btn"
      onClick={handleCopy}
    >
      {state === "copied" ? (
        <Check size={16} aria-hidden="true" />
      ): state === "failed" ? (
  <AlertCircle size={16} aria-hidden="true" />
) : (
        <Copy size={16} aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Copy failed"
            : "Copy as Markdown (for a CV)"}
      </span>
    </button>
  );
}


function CreditCards({ groups, active, onSelect }: { groups: CreditGroup[]; active: string | null; onSelect: (key: string | null) => void }) {
  if (groups.length === 0) {
    return (
      <p className="empty-panel-message">
        None of these PRs carry a program label yet. Hacktoberfest counts October PRs labelled <code>hacktoberfest-accepted</code>; GSSoC counts PRs
        labelled <code>gssoc</code>; CNCF, Apache, Mozilla and Python count by organization.
      </p>
    );
  }
  return (
    <div className="credit-grid" role="group" aria-label="Filter by program">
      {groups.map((g) => {
        const Icon = g.icon;
        return (
          <button
            key={g.key}
            type="button"
            className={`credit-card${active === g.key ? " is-active" : ""}`}
            style={{ "--program": g.color } as CSSProperties}
            aria-pressed={active === g.key}
            onClick={() => onSelect(active === g.key ? null : g.key)}
          >
            <span className="credit-card__icon" aria-hidden>
              <Icon size={18} />
            </span>
            <span className="credit-card__body">
              <strong>{g.label}</strong>
              <span>
                {g.count} merged PR{g.count === 1 ? "" : "s"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Report({ data }: { data: ContributionsData }) {
  const summary = useMemo(() => summarize(data), [data]);
  const groups = useMemo(() => creditGroups(data), [data]);
  const [credit, setCredit] = useState<string | null>(null);
  const [repo, setRepo] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const ids = credit ? new Set(groups.find((g) => g.key === credit)?.prIds) : null;
    return data.prs.filter((p) => (!ids || ids.has(p.id)) && (!repo || p.repo === repo));
  }, [data.prs, groups, credit, repo]);
  const shown = showAll ? filtered : filtered.slice(0, PRS_SHOWN);
  const capped = data.totalMerged > data.prs.length;

  if (data.prs.length === 0) {
    return (
      <div className="card-vignette repo-panel contrib-empty">
        <h3>No merged pull requests to other projects yet</h3>
        <p className="repo-panel__sub">
          {data.openCount > 0
            ? `@${data.login} has ${data.openCount} open pull request${data.openCount === 1 ? "" : "s"} waiting for review.`
            : `@${data.login} hasn't had a pull request merged into someone else's repository.`}{" "}
          Find a first issue in the programs below.
        </p>
        <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "programs", id: "first-timers", org: null })}>
          Browse beginner issues →
        </button>
      </div>
    );
  }

  return (
    <div className="contrib-report">
      <div className="contrib-stats">
        <div>
          <strong>
            <AnimatedValue value={formatNumber(data.totalMerged)} />
          </strong>
          <span>Merged PRs</span>
        </div>
        <div>
          <strong>
            <AnimatedValue value={formatNumber(data.openCount)} />
          </strong>
          <span>Open, in review</span>
        </div>
        <div>
          <strong>
            {summary.repos.length}
            {capped ? "+" : ""}
          </strong>
          <span>Projects</span>
        </div>
        <div>
          <strong>
            {summary.orgs}
            {capped ? "+" : ""}
          </strong>
          <span>Owners & orgs</span>
        </div>
        <div>
          <strong>{summary.lastMerged ? <RelativeTime date={summary.lastMerged} /> : "-"}</strong>
          <span>Latest merge</span>
        </div>
        <div>
          <strong>{summary.firstMerged ? formatDate(summary.firstMerged, { month: "short", year: "numeric" }) : "-"}</strong>
          <span>{capped ? "Earliest shown" : "First merge"}</span>
        </div>
      </div>
      {capped && (
        <p className="contrib-note">
          ℹ Showing the {data.prs.length} most recent of {formatNumber(data.totalMerged)} merged pull requests (GitHub search returns up to 100 at once).
        </p>
      )}

      <section className="card-vignette repo-panel" aria-labelledby="credits-title">
        <h3 id="credits-title">Programs these count toward</h3>
        <p className="repo-panel__sub">Pick a program to filter the list. Official program dashboards have the final word on what counts.</p>
        <CreditCards groups={groups} active={credit} onSelect={setCredit} />
      </section>

      <div className="contrib-grid">
        <section className="card-vignette repo-panel" aria-labelledby="monthly-title">
          <h3 id="monthly-title">Merged per month</h3>
          <p className="repo-panel__sub">Last 12 months, by merge date.</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={summary.monthly} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} vertical={false} />
              <XAxis dataKey="month" tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} interval={1} />
              <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "rgba(127,127,127,0.08)" }} />
              <Bar dataKey="prs" name="Merged PRs" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          {summary.languages.length > 0 && (
            <p className="contrib-langs">
              Mostly in{" "}
              {summary.languages
                .slice(0, 4)
                .map((l) => l.name)
                .join(", ")}
            </p>
          )}
        </section>

        <section className="card-vignette repo-panel" aria-labelledby="top-repos-title">
          <h3 id="top-repos-title">Top projects</h3>
          <p className="repo-panel__sub">Pick one to filter the list.</p>
          <ul className="contrib-repos">
            {summary.repos.slice(0, TOP_REPOS).map((r) => {
              const [owner, name] = r.repo.split("/");
              return (
                <li key={r.repo} className={repo === r.repo ? "is-active" : undefined}>
                  <button type="button" className="contrib-repos__name" aria-pressed={repo === r.repo} onClick={() => setRepo(repo === r.repo ? null : r.repo)}>
                    <img src={r.meta?.owner_avatar ?? `https://github.com/${owner}.png?size=40`} alt="" width={20} height={20} referrerPolicy="no-referrer" />
                    <span>{r.repo}</span>
                  </button>
                  <span className="contrib-repos__meta">
                    {r.meta && <span>★ {formatNumber(r.meta.stargazers_count)}</span>}
                    <strong>{r.count}</strong>
                  </span>
                  <button type="button" className="repo-buddy-link" onClick={() => navigate({ name: "repo", owner, repo: name })} title="Open in Repo Buddy">
                    Buddy →
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="card-vignette repo-panel" aria-labelledby="prs-title">
        <div className="repo-panel__head">
          <div>
            <h3 id="prs-title">Merged pull requests</h3>
            <p className="repo-panel__sub" aria-live="polite">
              {filtered.length} shown
              {credit || repo ? " (filtered)" : ""}
            </p>
          </div>
          {(credit || repo) && (
            <button
              type="button"
              className="chip"
              onClick={() => {
                setCredit(null);
                setRepo(null);
              }}
            >
              Clear filters ✕
            </button>
          )}
        </div>
        <ul className="repo-issues">
          {shown.map((p) => (
            <li key={p.id}>
              <a href={p.html_url} target="_blank" rel="noreferrer">
                <span className="repo-issues__title">{p.title}</span>
              </a>
              <div className="repo-issues__meta">
                <span className="program-issue__repo">
                  {p.repo}#{p.number}
                </span>
                <span>merged <RelativeTime date={p.merged_at} /></span>
                {prCredits(p, data.repos[p.repo.toLowerCase()]).map((c) => {
                  const Icon = c.icon;
                  return (
                    <span key={c.key} className="credit-tag" style={{ "--program": c.color } as CSSProperties}>
                      <Icon size={12} aria-hidden /> {c.label}
                    </span>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
        {filtered.length > PRS_SHOWN && (
          <button type="button" className="pdf-export-btn program-more" onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Show fewer" : `Show all ${filtered.length}`}
          </button>
        )}
      </section>
    </div>
  );
}

export default function Contributions({ username }: { username: string | null }) {
  const { data, error, isPending, refetch } = useContributions(username);
  useDocumentTitle(username ? `@${username} · Contributions` : "My contributions");

  return (
    <div className="dashboard contributions">
      <section className={`hero${username ? " hero--compact" : ""}`}>
        <span className="eyebrow">My contributions</span>
        <h1>Your open-source track record</h1>
        <p>Merged pull requests to other people's projects, and the programs (GSSoC, Hacktoberfest, CNCF and more) they count toward.</p>
        <SearchBar key={username ?? ""} initialValue={username ?? ""} autoFocus={!username} onSearch={(u) => navigate({ name: "contributions", username: u })} />
        {username && data && (
          <div className="hero-pdf-row">
            <ShareButton url={absoluteUrl({ name: "contributions", username: data.login })} title={`${data.login}'s open-source contributions`} />
            {data.prs.length > 0 && <CopyMarkdownButton data={data} />}
            <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "analyze", username: data.login })}>
              Full profile analysis
            </button>
          </div>
        )}
      </section>

      {!username && (
        <EmptyState
          icon={Award}
          title="Your open-source CV, in one page"
          text="Enter your GitHub username to list your merged pull requests to other people's projects, and see which programs they count toward."
          points={["GSSoC and Hacktoberfest credits", "CNCF, Apache, Mozilla, Python", "Monthly chart", "Copy as Markdown"]}
        />
      )}
      {username && (
        <section className="content">
          {error ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : isPending ? (
            <div className="contrib-report" aria-busy>
              <Skeleton height="90px" style={{ borderRadius: "var(--radius-lg)" }} />
              <Skeleton height="140px" style={{ borderRadius: "var(--radius-lg)" }} />
              <Skeleton height="320px" style={{ borderRadius: "var(--radius-lg)" }} />
            </div>
          ) : (
            <Report key={data.login} data={data} />
          )}
        </section>
      )}
    </div>
  );
}

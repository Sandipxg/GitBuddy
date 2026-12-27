import { useEffect, useMemo } from "react";
import AnimatedValue from "../AnimatedValue";
import { motion } from "motion/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ErrorState from "../ErrorState";
import Skeleton from "../Skeleton";
import { chartTooltipStyle } from "../chartStyles";
import { useRepoInsights, useRepoSearch } from "../../hooks/useRepoInsights";
import { assessRepo, BEGINNER_LABEL_RE, buildSimilarReposQuery, filterSimilarRepos, languageShares, type Assessment, type Check } from "../../lib/repoBuddy";
import RepoResultCard from "./RepoResultCard";
import { formatCompact, formatDate, formatNumber, formatSizeKb } from "../../lib/format";
import { RelativeTime } from "../RelativeTime";
import { languageColor } from "../../lib/languageColors";
import { useWatchlist, useWatches } from "../../stores/watchlist";
import { useRecents } from "../../stores/recents";
import { programsForRepo } from "../../lib/programs";
import { navigate } from "../../lib/router";
import type { RepoInsights } from "../../lib/types";

const STATUS_ICON: Record<Check["status"], string> = { good: "✓", ok: "~", bad: "✕", unknown: "?" };

export function ScoreRing({ score, verdict }: { score: number; verdict: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className={`score-ring score-ring--${verdict}`} role="img" aria-label={`Beginner score ${score} out of 100`}>
      <svg viewBox="0 0 120 120" width="132" height="132" aria-hidden>
        <circle cx="60" cy="60" r={r} className="score-ring__track" />
        <circle
          cx="60"
          cy="60"
          r={r}
          className="score-ring__value"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <span className="score-ring__label">
        <strong>
          <AnimatedValue value={score} />
        </strong>
        <small>/ 100</small>
      </span>
    </div>
  );
}

function VerdictCard({ a }: { a: Assessment }) {
  return (
    <section className={`card-vignette repo-verdict repo-verdict--${a.verdict.id}`} aria-labelledby="verdict-title">
      <div className="repo-verdict__head">
        <ScoreRing score={a.score} verdict={a.verdict.id} />
        <div>
          <span className="repo-verdict__kicker">Beginner friendliness</span>
          <h2 id="verdict-title">{a.verdict.title}</h2>
          <p>{a.verdict.summary}</p>
        </div>
      </div>

      <ul className="repo-checks">
        {a.checks.map((c) => (
          <li key={c.id} className={`repo-check repo-check--${c.status}`}>
            <span className="repo-check__icon" aria-hidden>
              {STATUS_ICON[c.status]}
            </span>
            <div className="repo-check__body">
              <div className="repo-check__row">
                <strong>{c.label}</strong>
                <span className="repo-check__pts">
                  {c.points}/{c.max}
                </span>
              </div>
              <div className="repo-check__bar" aria-hidden>
                <span style={{ width: `${(c.points / c.max) * 100}%` }} />
              </div>
              <p>{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>

      {a.warnings.length > 0 && (
        <ul className="repo-warnings" aria-label="Things to know">
          {a.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ActivityChart({ a }: { a: Assessment }) {
  const total = a.activity.weekly.reduce((s, w) => s + w.commits, 0);
  return (
    <div className="card-vignette repo-panel">
      <h3>Commit activity</h3>
      <p className="repo-panel__sub">
        Commits per week on the default branch, last 12 weeks
        {a.activity.commits90dCapped ? " (latest 100 commits shown)" : ""}.
      </p>
      {total === 0 ? (
        <p className="empty-panel-message">No commits in the last 12 weeks.</p>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={a.activity.weekly} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} vertical={false} />
            <XAxis dataKey="week" tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} interval={1} />
            <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "rgba(127,127,127,0.08)" }} />
            <Bar dataKey="commits" name="Commits" fill="var(--accent)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

function PullPanel({ a }: { a: Assessment }) {
  const p = a.pulls;
  const items = [
    { label: "Merge rate", value: p.mergeRate === null ? "—" : `${Math.round(p.mergeRate * 100)}%` },
    {
      label: "Median time to merge",
      value: p.medianMergeDays === null ? "—" : p.medianMergeDays < 1 ? "< 1 day" : `${Math.round(p.medianMergeDays)} days`,
    },
    { label: "Merged from outsiders", value: formatNumber(p.outsideMerged) },
    { label: "First-time contributors", value: formatNumber(p.firstTimeMerged) },
  ];
  return (
    <div className="card-vignette repo-panel">
      <h3>Pull requests</h3>
      <p className="repo-panel__sub">From the last {p.sample || "few"} closed pull requests (bots excluded).</p>
      <div className="repo-mini-stats">
        {items.map((i) => (
          <div key={i.label}>
            <strong>{i.value}</strong>
            <span>{i.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LanguagesPanel({ data }: { data: RepoInsights }) {
  const shares = languageShares(data.languages);
  return (
    <div className="card-vignette repo-panel">
      <h3>Languages</h3>
      <p className="repo-panel__sub">What you'll be working with.</p>
      {shares.length === 0 ? (
        <p className="empty-panel-message">No language data.</p>
      ) : (
        <>
          <div className="repo-lang-bar" aria-hidden>
            {shares.map((l) => (
              <span key={l.name} style={{ width: `${l.percent}%`, background: languageColor(l.name) }} />
            ))}
          </div>
          <ul className="repo-lang-list">
            {shares.map((l) => (
              <li key={l.name}>
                <span className="lang-dot" style={{ backgroundColor: languageColor(l.name) }} />
                {l.name}
                <small>{l.percent < 0.1 ? "<0.1" : l.percent.toFixed(1)}%</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ContributorsPanel({ data }: { data: RepoInsights }) {
  const people = (data.contributors ?? []).filter((c) => !c.bot).slice(0, 10);
  return (
    <div className="card-vignette repo-panel">
      <h3>Top contributors</h3>
      <p className="repo-panel__sub">The people most likely to review your work.</p>
      {people.length === 0 ? (
        <p className="empty-panel-message">No contributor data.</p>
      ) : (
        <ul className="repo-people">
          {people.map((c) => (
            <li key={c.login}>
              <a href={c.html_url} target="_blank" rel="noreferrer" title={`${c.login}: ${formatNumber(c.contributions)} commits`}>
                <img src={c.avatar_url} alt="" width={36} height={36} loading="lazy" referrerPolicy="no-referrer" />
                <span>{c.login}</span>
                <small>{formatCompact(c.contributions)}</small>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function issuesUrl(data: RepoInsights, a: Assessment): string {
  const label = a.issues.beginner.flatMap((i) => i.labels).find((l) => BEGINNER_LABEL_RE.test(l)) ?? "good first issue";
  return `${data.repo.html_url}/issues?q=${encodeURIComponent(`is:issue is:open no:assignee label:"${label}"`)}`;
}

function IssuesPanel({ data, a }: { data: RepoInsights; a: Assessment }) {
  const list = [...a.issues.beginnerOpen, ...a.issues.beginner.filter((i) => i.assigned)].slice(0, 8);
  return (
    <div className="card-vignette repo-panel repo-panel--wide">
      <div className="repo-panel__head">
        <div>
          <h3>Beginner issues</h3>
          <p className="repo-panel__sub">Open issues under the project's beginner labels, unassigned first.</p>
        </div>
        {data.repo.has_issues && (
          <a className="pdf-export-btn" href={issuesUrl(data, a)} target="_blank" rel="noreferrer">
            All on GitHub ↗
          </a>
        )}
      </div>
      {list.length === 0 ? (
        <p className="empty-panel-message">
          No beginner-labelled issues right now.{" "}
          {data.repo.has_issues && "Docs fixes, tests and small bugs are often welcome anyway. Ask in an issue first."}
        </p>
      ) : (
        <ul className="repo-issues">
          {list.map((i) => (
            <li key={i.number} className={i.assigned ? "is-assigned" : undefined}>
              <a href={i.html_url} target="_blank" rel="noreferrer">
                <span className="repo-issues__num">#{i.number}</span>
                <span className="repo-issues__title">{i.title}</span>
              </a>
              <div className="repo-issues__meta">
                {i.labels.slice(0, 3).map((l) => (
                  <span key={l} className={`repo-label${BEGINNER_LABEL_RE.test(l) ? " repo-label--beginner" : ""}`}>
                    {l}
                  </span>
                ))}
                <span>opened <RelativeTime date={i.created_at} /></span>
                <span>💬 {i.comments}</span>
                {i.assigned && <span className="repo-issues__taken">assigned</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NextSteps({ data, a }: { data: RepoInsights; a: Assessment }) {
  const { repo, community } = data;
  const readme = `${repo.html_url}#readme`;
  const steps = [
    {
      title: "Read the guidelines",
      text: community?.contributing ? (
        <>
          Start with the{" "}
          <a href={community.contributing} target="_blank" rel="noreferrer">
            contributing guide
          </a>{" "}
          and the{" "}
          <a href={readme} target="_blank" rel="noreferrer">
            README
          </a>
          : setup, code style and how PRs are reviewed.
        </>
      ) : (
        <>
          There's no contributing guide, so read the{" "}
          <a href={readme} target="_blank" rel="noreferrer">
            README
          </a>{" "}
          and look at a few merged PRs to learn the conventions.
        </>
      ),
    },
    {
      title: "Pick an issue and say hello",
      text: (
        <>
          Choose one of the{" "}
          <a href={issuesUrl(data, a)} target="_blank" rel="noreferrer">
            unassigned beginner issues
          </a>
          , comment that you'd like to work on it, and wait for a maintainer to confirm.
        </>
      ),
    },
    {
      title: "Fork, clone and run it locally",
      text: (
        <>
          <a href={`${repo.html_url}/fork`} target="_blank" rel="noreferrer">
            Fork the repo
          </a>
          , then <code>git clone https://github.com/&lt;you&gt;/{repo.name}.git</code> and follow the setup steps until the tests pass.
        </>
      ),
    },
    {
      title: "Make a small, focused change",
      text: (
        <>
          Create a branch (<code>git checkout -b fix-issue-123</code>), keep the change small, and add or update tests.
        </>
      ),
    },
    {
      title: "Open a pull request",
      text: (
        <>
          Push your branch and open a PR against <code>{repo.default_branch}</code>. Link the issue (<code>Fixes #123</code>) and
          reply to review comments. {a.pulls.medianMergeDays !== null && `PRs here usually merge in about ${Math.max(1, Math.round(a.pulls.medianMergeDays))} day(s).`}
        </>
      ),
    },
  ];
  if (repo.has_discussions) {
    steps.splice(1, 0, {
      title: "Join the discussion",
      text: (
        <>
          This project uses{" "}
          <a href={`${repo.html_url}/discussions`} target="_blank" rel="noreferrer">
            GitHub Discussions
          </a>
          . It's a good place to ask questions before you start.
        </>
      ),
    });
  }

  return (
    <section className="card-vignette repo-panel repo-panel--wide repo-steps">
      <h3>Your first contribution</h3>
      <ol>
        {steps.map((s) => (
          <li key={s.title}>
            <strong>{s.title}</strong>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ProgramBadges({ fullName, topics }: { fullName: string; topics: string[] }) {
  const programs = programsForRepo(fullName, topics);
  if (programs.length === 0) return null;
  return (
    <div className="repo-programs">
      <span>Part of</span>
      {programs.map((p) => {
        const Icon = p.icon;
        return (
          <button
            key={p.id}
            type="button"
            className="chip"
            title={`More ${p.short} projects and issues`}
            onClick={() => navigate({ name: "programs", id: p.id, org: null })}
          >
            <Icon size={13} aria-hidden /> {p.short}
          </button>
        );
      })}
    </div>
  );
}

function RepoHeader({ data, a }: { data: RepoInsights; a: Assessment }) {
  const { repo, releases, contributors } = data;
  const { account, watches, toggle } = useWatchlist();
  const watched = watches.some((w) => w.fullName.toLowerCase() === repo.full_name.toLowerCase());
  const visit = useWatches((s) => s.visit);
  useEffect(() => {
    visit(account, repo.full_name);
  }, [account, repo.full_name, visit]);
  const latest = releases?.[0];
  const people = contributors?.filter((c) => !c.bot).length ?? null;
  const lastCommit = data.commits?.find((c) => c.date)?.date ?? repo.pushed_at;
  const stats = [
    { label: "Stars", value: formatNumber(repo.stargazers_count) },
    { label: "Forks", value: formatNumber(repo.forks_count) },
    { label: "Watchers", value: formatNumber(repo.subscribers_count) },
    { label: "Open issues + PRs", value: formatNumber(repo.open_issues_count) },
    { label: "Contributors", value: people === null ? "—" : people >= 100 ? "100+" : formatNumber(people) },
    { label: "Commits (90 days)", value: a.activity.commits90dCapped ? "100+" : formatNumber(a.activity.commits90d) },
    {
      label: "Last commit",
      value: lastCommit ?? "—",
    },
    { label: "Latest release", value: latest ? latest.tag : "None" },
  ];

  return (
    <div className="profile-card repo-hero">
      <div className="repo-hero__row">
        <img className="repo-hero__avatar" src={repo.owner.avatar_url} alt="" width={72} height={72} referrerPolicy="no-referrer" />
        <div className="repo-hero__info">
          <span className="profile-kicker">
            {repo.owner.type === "Organization" ? "Organization" : "User"} repository · created {formatDate(repo.created_at, { month: "short", year: "numeric" })} ·{" "}
            {formatSizeKb(repo.size)}
          </span>
          <h2>
            <a href={repo.html_url} target="_blank" rel="noreferrer">
              <span className="repo-hero__owner">{repo.owner.login} /</span> {repo.name}
            </a>
          </h2>
          <p className="profile-bio">{repo.description || "No description provided."}</p>
          <div className="profile-badges-row">
            <button type="button" className="chip" onClick={() => toggle(account, repo.full_name)}>
              {watched ? "Unwatch" : "Watch"}
            </button>
            {repo.language && (
              <span className="badge">
                <span className="lang-dot" style={{ backgroundColor: languageColor(repo.language) }} /> {repo.language}
              </span>
            )}
            {repo.license && <span className="badge">⚖ {repo.license.spdx_id && repo.license.spdx_id !== "NOASSERTION" ? repo.license.spdx_id : repo.license.name}</span>}
            {repo.archived && <span className="badge badge--danger">Archived</span>}
            {repo.fork && <span className="badge">Fork</span>}
            {repo.homepage && (
              <a className="badge" href={repo.homepage} target="_blank" rel="noreferrer">
                🔗 {repo.homepage.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
            )}
          </div>
          <ProgramBadges fullName={repo.full_name} topics={repo.topics} />
          {repo.topics.length > 0 && (
            <div className="rb-topics">
              {repo.topics.slice(0, 10).map((t) => (
                <span key={t} className="rb-topic">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="analysis-stat-grid">
        {stats.map((s) => (
          <div key={s.label} className="analysis-stat">
            <span>{s.label}</span>
            <strong>{s.label === "Last commit" && lastCommit ? <RelativeTime date={lastCommit} /> : <AnimatedValue value={s.value} />}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="repo-report" aria-busy="true" aria-label="Loading repository">
      <div className="profile-card skeleton-container">
        <Skeleton width="72px" height="72px" style={{ borderRadius: "18px" }} />
        <div className="profile-info">
          <Skeleton width="45%" height="2rem" />
          <Skeleton width="70%" height="1rem" style={{ marginTop: "1rem" }} />
        </div>
      </div>
      <Skeleton height="320px" style={{ borderRadius: "var(--radius-lg)" }} />
      <p className="repo-loading-note">Reading commits, pull requests, issues and community files…</p>
    </div>
  );
}

function SimilarReposPanel({ data, a }: { data: RepoInsights; a: Assessment }) {
  const query = useMemo(() => buildSimilarReposQuery(data.repo), [data.repo]);
  const { data: results, isPending, error } = useRepoSearch(query, "stars");
  const similar = useMemo(() => filterSimilarRepos(results?.items ?? [], data.repo.full_name, 6), [results, data.repo.full_name]);

  if (!query || error || (!isPending && similar.length === 0)) return null;

  return (
    <section className="card-vignette repo-panel repo-panel--wide">
      <h3>Similar beginner-friendly repositories</h3>
      <p className="repo-panel__sub">
        {a.verdict.id === "avoid" || a.verdict.id === "maybe"
          ? "Looking for a better fit? Active projects with a similar stack and open beginner issues."
          : "Active projects with a similar stack and open beginner issues."}
      </p>
      {isPending ? (
        <div className="repo-results">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} height="160px" style={{ borderRadius: "var(--radius)" }} />
          ))}
        </div>
      ) : (
        <ul className="repo-results">
          {similar.map((r) => (
            <RepoResultCard key={r.id} repo={r} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Full Repo Buddy report for one repository. */
export default function RepoReport({ owner, repo }: { owner: string; repo: string }) {
  const { data, error, isPending, refetch } = useRepoInsights(owner, repo);
  const addRepo = useRecents((s) => s.addRepo);
  const assessment = useMemo(() => (data ? assessRepo(data) : null), [data]);

  useEffect(() => {
    if (data) addRepo({ fullName: data.repo.full_name, avatarUrl: data.repo.owner.avatar_url });
  }, [data, addRepo]);

  if (isPending) return <ReportSkeleton />;
  if (error) return <ErrorState error={error} subject="repository" onRetry={() => refetch()} />;
  if (!data || !assessment) return null;

  return (
    <motion.div className="repo-report" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <RepoHeader data={data} a={assessment} />
      <VerdictCard a={assessment} />
      <div className="repo-grid">
        <ActivityChart a={assessment} />
        <PullPanel a={assessment} />
        <IssuesPanel data={data} a={assessment} />
        <LanguagesPanel data={data} />
        <ContributorsPanel data={data} />
        {!data.repo.archived && <NextSteps data={data} a={assessment} />}
        <SimilarReposPanel data={data} a={assessment} />
      </div>
    </motion.div>
  );
}

import { GitCompareArrows } from "lucide-react";
import EmptyState from "../components/EmptyState";
import { useMemo } from "react";
import { motion } from "framer-motion";
import ComparisonSearch from "../components/ComparisonSearch";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import ShareButton from "../components/ShareButton";
import { ScoreRing } from "../components/repo/RepoReport";
import { useRepoInsights } from "../hooks/useRepoInsights";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { parseRepoRef } from "../lib/github";
import { assessRepo } from "../lib/repoBuddy";
import { cellText, compareRows, recommend, rowWinner, type RepoSide, type Side } from "../lib/repoCompare";
import { absoluteUrl, navigate } from "../lib/router";
import { formatCompact } from "../lib/format";
import { languageColor } from "../lib/languageColors";

const EXAMPLES: [string, string][] = [
  ["excalidraw/excalidraw", "tldraw/tldraw"],
  ["vitejs/vite", "webpack/webpack"],
  ["fastapi/fastapi", "pallets/flask"],
];

const split = (full: string) => {
  const [owner, repo] = full.split("/");
  return { owner, repo };
};

function useSide(full: string) {
  const { owner, repo } = split(full);
  const query = useRepoInsights(owner, repo);
  const side = useMemo<RepoSide | null>(() => (query.data ? { data: query.data, assessment: assessRepo(query.data) } : null), [query.data]);
  return { ...query, side };
}

function SideHeader({ side, highlight }: { side: RepoSide; highlight: boolean }) {
  const { repo } = side.data;
  const { assessment: a } = side;
  const [owner, name] = repo.full_name.split("/");
  return (
    <div className={`card-vignette rc-side repo-verdict--${a.verdict.id}${highlight ? " is-winner" : ""}`}>
      {highlight && <span className="rc-side__pick">Better first pick</span>}
      <div className="rc-side__top">
        <img src={repo.owner.avatar_url} alt="" width={40} height={40} referrerPolicy="no-referrer" />
        <div>
          <a href={repo.html_url} target="_blank" rel="noreferrer" className="rc-side__name">
            <span>{owner} /</span> {name}
          </a>
          <div className="rc-side__meta">
            {repo.language && (
              <span>
                <span className="lang-dot" style={{ backgroundColor: languageColor(repo.language) }} /> {repo.language}
              </span>
            )}
            <span>★ {formatCompact(repo.stargazers_count)}</span>
            {repo.archived && <span className="badge badge--danger">Archived</span>}
          </div>
        </div>
      </div>
      <p className="rc-side__desc">{repo.description || "No description provided."}</p>
      <div className="rc-side__verdict">
        <ScoreRing score={a.score} verdict={a.verdict.id} />
        <div>
          <strong>{a.verdict.title}</strong>
          <p>{a.verdict.summary}</p>
        </div>
      </div>
      <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "repo", owner, repo: name })}>
        Full report →
      </button>
    </div>
  );
}

function CompareBody({ first, second }: { first: string; second: string }) {
  const a = useSide(first);
  const b = useSide(second);

  if (a.error || b.error) {
    return (
      <div className="rc-errors">
        {a.error && <ErrorState error={a.error} subject="repository" onRetry={() => a.refetch()} />}
        {b.error && <ErrorState error={b.error} subject="repository" onRetry={() => b.refetch()} />}
      </div>
    );
  }
  if (!a.side || !b.side) {
    return (
      <div className="rc-loading" aria-busy="true">
        <div className="rc-columns">
          <Skeleton height="320px" style={{ borderRadius: "var(--radius-lg)" }} />
          <Skeleton height="320px" style={{ borderRadius: "var(--radius-lg)" }} />
        </div>
        <p className="repo-loading-note">Reading commits, pull requests and issues for both repositories…</p>
      </div>
    );
  }

  const rows = compareRows(a.side, b.side);
  const rec = recommend(rows);
  const names: Record<Side, string> = { first: a.side.data.repo.full_name, second: b.side.data.repo.full_name };
  const checks = a.side.assessment.checks.map((c, i) => ({ ...c, other: b.side!.assessment.checks[i] }));

  return (
    <motion.div className="rc-body" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <section className={`card-vignette rc-recommendation${rec.winner === "tie" ? " is-tie" : ""}`} aria-live="polite">
        <span className="rc-recommendation__icon" aria-hidden>
          {rec.winner === "tie" ? "🤝" : "👉"}
        </span>
        <div>
          {rec.winner === "tie" ? (
            <>
              <h2>It's a close call</h2>
              <p>Both repositories look equally suitable. Pick the one whose code and community you're more excited about.</p>
            </>
          ) : (
            <>
              <h2>
                For a first contribution, <strong>{names[rec.winner]}</strong> looks like the better pick
              </h2>
              <p>It has {rec.reasons.join(", ")}.</p>
              <p className="rc-recommendation__tally">
                Ahead on {rec.tally[rec.winner]} metric{rec.tally[rec.winner] === 1 ? "" : "s"}, behind on{" "}
                {rec.tally[rec.winner === "first" ? "second" : "first"]}.
              </p>
            </>
          )}
        </div>
      </section>

      <div className="rc-columns">
        <SideHeader side={a.side} highlight={rec.winner === "first"} />
        <SideHeader side={b.side} highlight={rec.winner === "second"} />
      </div>

      <section className="card-vignette rc-table" aria-label="Beginner checks">
        <h3>Beginner checks</h3>
        <div className="rc-row rc-row--head" aria-hidden>
          <div className="rc-cell rc-cell--first">{names.first}</div>
          <div className="rc-label" />
          <div className="rc-cell rc-cell--second">{names.second}</div>
        </div>
        {checks.map((c) => {
          const w = c.points === c.other.points ? null : c.points > c.other.points ? "first" : "second";
          return (
            <div key={c.id} className="rc-row">
              <div className={`rc-cell rc-cell--first${w === "first" ? " is-win" : ""}`}>
                <strong>
                  {c.points}/{c.max}
                </strong>
                <span className="rc-bar">
                  <span style={{ width: `${(c.points / c.max) * 100}%` }} />
                </span>
                <small>{c.detail}</small>
              </div>
              <div className="rc-label">{c.label}</div>
              <div className={`rc-cell rc-cell--second${w === "second" ? " is-win" : ""}`}>
                <strong>
                  {c.other.points}/{c.other.max}
                </strong>
                <span className="rc-bar">
                  <span style={{ width: `${(c.other.points / c.other.max) * 100}%` }} />
                </span>
                <small>{c.other.detail}</small>
              </div>
            </div>
          );
        })}
      </section>

      <section className="card-vignette rc-table" aria-label="Metrics">
        <h3>Metrics</h3>
        <div className="rc-row rc-row--head" aria-hidden>
          <div className="rc-cell rc-cell--first">{names.first}</div>
          <div className="rc-label" />
          <div className="rc-cell rc-cell--second">{names.second}</div>
        </div>
        {rows.map((r) => {
          const w = rowWinner(r);
          return (
            <div key={r.id} className={`rc-row rc-row--metric${r.better === "none" ? " is-context" : ""}`}>
              <div className={`rc-cell rc-cell--first${w === "first" ? " is-win" : ""}`}>
                <strong>{cellText(r, "first")}</strong>
              </div>
              <div className="rc-label">
                {r.label}
                {r.better !== "none" && <small>{r.better === "higher" ? "higher is better" : "lower is better"}</small>}
              </div>
              <div className={`rc-cell rc-cell--second${w === "second" ? " is-win" : ""}`}>
                <strong>{cellText(r, "second")}</strong>
              </div>
            </div>
          );
        })}
      </section>

      {(a.side.assessment.warnings.length > 0 || b.side.assessment.warnings.length > 0) && (
        <div className="rc-columns">
          {[a.side, b.side].map((s) => (
            <ul key={s.data.repo.full_name} className="repo-warnings" aria-label={`Things to know about ${s.data.repo.full_name}`}>
              {s.assessment.warnings.length === 0 ? <li>No warnings for {s.data.repo.full_name}.</li> : s.assessment.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          ))}
        </div>
      )}
    </motion.div>
  );
}

/** Two Repo Buddy reports side by side, with a recommendation. */
export default function RepoCompare({ first, second }: { first: string | null; second: string | null }) {
  const both = first && second;
  useDocumentTitle(both ? `${first} vs ${second} · Repo Buddy` : "Compare repositories · Repo Buddy");
  const parse = (input: string) => {
    const ref = parseRepoRef(input);
    return ref ? `${ref.owner}/${ref.repo}` : null;
  };

  return (
    <div className="dashboard repo-buddy">
      <section className={`hero${both ? " hero--compact" : ""}`}>
        <span className="eyebrow">Repo Buddy · Compare</span>
        <h1>Which repo should you contribute to?</h1>
        <p>Two repositories side by side: beginner score, activity, maintainer response and newcomer issues.</p>
        <ComparisonSearch
          key={`${first}|${second}`}
          initialFirst={first ?? ""}
          initialSecond={second ?? ""}
          parse={parse}
          labels={["Repository 1", "Repository 2"]}
          placeholders={["owner/repo", "owner/repo"]}
          submitLabel="Compare repos"
          invalidMessage={`"{value}" isn't an owner/repo name or repository URL.`}
          sameMessage="Pick two different repositories to compare."
          onSearch={({ first: f, second: s }) => navigate({ name: "repoCompare", first: f, second: s })}
        />
        {!both && (
          <div className="home-examples">
            <span>Try</span>
            {EXAMPLES.map(([x, y]) => (
              <button key={x + y} type="button" className="chip" onClick={() => navigate({ name: "repoCompare", first: x, second: y })}>
                {x.split("/")[1]} vs {y.split("/")[1]}
              </button>
            ))}
          </div>
        )}
        {both && (
          <div className="hero-pdf-row">
            <ShareButton url={absoluteUrl({ name: "repoCompare", first, second })} title={`${first} vs ${second} on Repo Buddy`} />
          </div>
        )}
      </section>

      {both ? (
        <section className="content">
          <CompareBody key={`${first}|${second}`} first={first} second={second} />
        </section>
      ) : (
        <EmptyState
          icon={GitCompareArrows}
          title="Not sure where to start?"
          text="Pick two repositories and Repo Buddy will tell you which one is the better first contribution, and why."
          points={["Beginner score for both", "Activity and merge speed", "Unclaimed beginner issues", "A clear recommendation"]}
        />
      )}
    </div>
  );
}

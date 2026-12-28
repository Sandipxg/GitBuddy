import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCollaboration } from "../hooks/useRepoInsights";
import { formatDays, summarizeCollaboration, type OutcomeStats } from "../lib/collaboration";
import { formatNumber } from "../lib/format";
import { describeError } from "../lib/github";
import { chartTooltipStyle } from "./chartStyles";
import Skeleton from "./Skeleton";

const COLORS = { done: "var(--brand)", open: "var(--blue)", dropped: "var(--text-subtle)" };

interface OutcomeProps {
  title: string;
  stats: OutcomeStats;
  labels: { done: string; dropped: string; rate: string; time: string };
}

function Outcomes({ title, stats, labels }: OutcomeProps) {
  const parts = [
    { key: "done", label: labels.done, value: stats.done },
    { key: "open", label: "Open", value: stats.open },
    { key: "dropped", label: labels.dropped, value: stats.dropped },
  ] as const;

  return (
    <div className="collab-outcomes">
      <h4>
        {title} <span>{formatNumber(stats.total)} opened</span>
      </h4>
      <div className="collab-bar" aria-hidden>
        {parts.map((p) => p.value > 0 && <span key={p.key} style={{ flexGrow: p.value, background: COLORS[p.key] }} />)}
      </div>
      <ul className="collab-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="lang-dot" style={{ backgroundColor: COLORS[p.key] }} aria-hidden />
            {p.label} <strong>{formatNumber(p.value)}</strong>
          </li>
        ))}
      </ul>
      <dl className="collab-facts">
        <div>
          <dt>{labels.rate}</dt>
          <dd>{stats.successRate === null ? "–" : `${Math.round(stats.successRate)}%`}</dd>
        </div>
        <div>
          <dt>{labels.time}</dt>
          <dd>{stats.medianDays === null ? "–" : formatDays(stats.medianDays)}</dd>
        </div>
      </dl>
    </div>
  );
}

export default function CollaborationPanel({ username }: { username: string }) {
  const { data, isPending, error, refetch } = useCollaboration(username);
  const summary = useMemo(() => (data ? summarizeCollaboration(data) : null), [data]);

  const body = () => {
    if (isPending) {
      return (
        <div className="activity-skeleton" aria-busy="true" aria-label="Loading issue and pull request analytics">
          <Skeleton height="7rem" style={{ borderRadius: "var(--radius-sm)" }} />
          <Skeleton height="4rem" style={{ borderRadius: "var(--radius-sm)" }} />
        </div>
      );
    }
    if (error) {
      return (
        <div className="activity-error">
          <p>{describeError(error)}</p>
          <button type="button" className="repo-page-btn" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      );
    }
    if (!summary) return null;

    const { pulls, issues, reviewed, projects, outsideShare, monthly, empty, incomplete } = summary;
    if (empty) {
      return <p className="empty-panel-message">No public pull requests, issues or reviews yet.</p>;
    }

    const showChart = monthly.length > 0;
    const samples = [
      pulls.sampledFrom !== null && `${formatNumber(pulls.sampledFrom)} pull requests`,
      issues.sampledFrom !== null && `${formatNumber(issues.sampledFrom)} issues`,
    ].filter(Boolean);

    return (
      <>
        <div className="collab-grid">
          <Outcomes
            title="Pull requests"
            stats={pulls}
            labels={{ done: "Merged", dropped: "Closed unmerged", rate: "Merge rate", time: "Median time to merge" }}
          />
          <Outcomes
            title="Issues"
            stats={issues}
            labels={{ done: "Completed", dropped: "Not planned", rate: "Resolution rate", time: "Median time to resolve" }}
          />
        </div>

        <dl className="collab-facts collab-facts--wide">
          <div>
            <dt>PRs reviewed for others</dt>
            <dd>{reviewed === null ? "–" : formatNumber(reviewed)}</dd>
          </div>
          <div>
            <dt>Outside projects</dt>
            <dd>{formatNumber(projects)}</dd>
          </div>
          <div>
            <dt>PRs to outside projects</dt>
            <dd>{outsideShare === null ? "–" : `${Math.round(outsideShare)}%`}</dd>
          </div>
        </dl>

        {showChart && (
          <figure className="collab-chart">
            <figcaption>Pull requests by month opened</figcaption>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "rgba(127,127,127,0.08)" }} />
                {/* No animation: a PDF export would capture the bars mid-move. */}
                <Bar dataKey="merged" stackId="prs" maxBarSize={48} isAnimationActive={false} name="Merged" fill={COLORS.done} />
                <Bar dataKey="open" stackId="prs" maxBarSize={48} isAnimationActive={false} name="Open" fill={COLORS.open} />
                <Bar dataKey="closed" stackId="prs" maxBarSize={48} isAnimationActive={false} name="Closed unmerged" fill={COLORS.dropped} />
              </BarChart>
            </ResponsiveContainer>
          </figure>
        )}

        {(samples.length > 0 || incomplete) && (
          <p className="collab-note">
            {samples.length > 0 && `Totals and rates cover everything. ${showChart ? "Times, projects and months" : "Times and projects"} use the latest ${samples.join(" and ")}. `}
            {incomplete && "GitHub's search timed out, so some numbers may be too low."}
          </p>
        )}
      </>
    );
  };

  return (
    <section className="card-vignette analysis-span-2" aria-labelledby="collaboration-title">
      <div className="panel-title-row">
        <h3 id="collaboration-title">Issues & pull requests</h3>
        <span className="activity-feed__meta">Public work, all time</span>
      </div>
      {body()}
    </section>
  );
}

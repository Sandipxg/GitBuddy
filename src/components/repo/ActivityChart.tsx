import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "motion/react";
import { Bar, BarChart, CartesianGrid, Rectangle, type BarShapeProps, ResponsiveContainer, Tooltip, usePlotArea, useYAxisScale, XAxis, YAxis } from "recharts";
import { formatCompact, formatNumber } from "../../lib/format";
import { describeError, fetchCommitActivity, GitHubApiError } from "../../lib/github";
import { monthlyActivity, weeklyActivity, type ActivityStats } from "../../lib/repoBuddy";
import type { RepoInsights } from "../../lib/types";
import { useGithubToken } from "../../stores/auth";
import { useRateLimit } from "../../stores/settings";
import ChartTable from "../ChartTable";

function ActivityTip({ x, title, count }: { x: number; title: string; count: number }) {
  const plot = usePlotArea();
  const scale = useYAxisScale();
  const y = scale?.(count);
  if (!plot || y == null) return null;
  const left = Math.max(0, Math.min(x - 62, plot.x + plot.width - 124));
  return (
    <>
      <span className="repo-activity__guide" style={{ left: x, top: plot.y, height: plot.height }} />
      <span className="repo-activity__point" style={{ left: x, top: y }} />
      <div className="repo-activity__tip" style={{ left, top: y < 76 ? y + 10 : y - 74 }}>
        {title}
        <strong>{formatNumber(count)} {count === 1 ? "commit" : "commits"}</strong>
      </div>
    </>
  );
}

export default function ActivityChart({ data, activity }: { data: RepoInsights; activity: ActivityStats }) {
  const [monthly, setMonthly] = useState(false);
  const reducedMotion = useReducedMotion();
  const token = useGithubToken();
  const setRateLimit = useRateLimit((s) => s.setRateLimit);
  const name = data.repo.full_name;
  // Both views share one cached request, independent of the report's latest 100 commits.
  const history = useQuery({
    queryKey: ["commit-activity", name.toLowerCase(), token ? "auth" : "anon"],
    queryFn: ({ signal }) => fetchCommitActivity(name, { signal, token, onRateLimit: setRateLimit }),
    retry: (attempt, error) => error instanceof GitHubApiError && error.status === 202 && attempt < 2,
    retryDelay: 3000,
  });
  const sampled = !monthly && history.isError && !!data.commits?.length;
  const periods = monthly ? monthlyActivity : weeklyActivity;
  const [openedAt] = useState(Date.now);
  const now = history.dataUpdatedAt || openedAt;
  const bars: { label: string; commits: number; start?: number }[] = sampled
    ? activity.weekly.map(({ week, commits }) => ({ label: week, commits }))
    : periods(history.data ?? [], now);
  const range = new Intl.DateTimeFormat(undefined, {
    month: "short", day: monthly ? undefined : "numeric", year: "numeric", timeZone: "UTC",
  }).formatRange(bars[0]?.start ?? now, now);
  const total = bars.reduce((sum, bar) => sum + bar.commits, 0);
  const peak = Math.max(...bars.map((bar) => bar.commits));
  const peaks = bars.filter((bar) => bar.commits === peak);
  const unit = monthly ? "month" : "week";

  function renderBar({ x, y, width, height, index, isActive }: BarShapeProps) {
    if (!height) return <g />;
    const isPeak = bars[index]?.commits === peak;
    const radius = Math.min(7, width / 2, height / 2);
    return (
      <g>
        <Rectangle x={x} y={y} width={width} height={height} radius={radius}
          className="repo-activity__bar" fill="var(--accent)" fillOpacity={isPeak ? 1 : 0.78}
          data-active={isActive} />
        {isPeak && <circle cx={x + width / 2} cy={y} r={4} fill="var(--surface)" stroke="var(--brand-text)" strokeWidth={2} />}
      </g>
    );
  }

  const tick = { fill: "var(--text-muted)", fontSize: 11 };

  return (
    <section className="card-vignette repo-panel repo-activity" aria-label="Commit activity">
      <div className="repo-panel__head">
        <h3>Commit activity</h3>
        <div className="repo-activity__switch" role="group" aria-label="Group commits by">
          <button type="button" aria-pressed={!monthly} onClick={() => setMonthly(false)}>Weekly</button>
          <button type="button" aria-pressed={monthly} onClick={() => setMonthly(true)}>Monthly</button>
        </div>
      </div>
      <p className="repo-panel__sub">
        {sampled ? "Statistics unavailable. Showing the latest 100 commits at most."
          : `${range} · Default branch · UTC`}
      </p>
      {history.isPending ? (
        <p className="empty-panel-message" role="status">Loading commit activity…</p>
      ) : history.isError && !sampled ? (
        <div className="empty-panel-message" role="alert">
          <p>{describeError(history.error)}</p>
          <button type="button" className="pdf-export-btn" onClick={() => history.refetch()}>Retry</button>
        </div>
      ) : total === 0 ? (
        <p className="empty-panel-message">No commits in the last 12 {unit}s.</p>
      ) : (
        <>
          <dl className="repo-activity__stats" aria-live="polite">
            <div><dt>{sampled ? "Sample total" : "Total"}</dt><dd>{formatNumber(total)}</dd></div>
            <div><dt>Avg / {unit}</dt><dd>{formatNumber(Math.round(total / bars.length * 10) / 10)}</dd></div>
            <div>
              <dt>Peak {unit}{peaks.length > 1 ? "s" : ""}</dt>
              <dd>{peaks.length > 2 ? `${peaks.length} tied` : peaks.map((bar) => bar.label).join(", ")}</dd>
            </div>
          </dl>
          <div className="repo-activity__legend" aria-hidden="true">
            <span>Commits</span><span>Peak {unit}{peaks.length > 1 ? "s" : ""}</span>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={bars} barCategoryGap="17%" margin={{ top: 14, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" opacity={0.85} vertical={false} />
              <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="equidistantPreserveEnd" minTickGap={8} />
              <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={42} tickFormatter={formatCompact} />
              <Tooltip position={{ x: 0, y: 0 }} cursor={false} isAnimationActive={false}
                content={({ active, label, coordinate }) => {
                  const bar = bars.find((item) => item.label === label);
                  if (!active || !bar || !coordinate) return null;
                  const title = monthly && bar.start !== undefined
                    ? new Date(bar.start).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" })
                    : `Week of ${bar.label}`;
                  return <ActivityTip x={coordinate.x} title={title} count={bar.commits} />;
                }} />
              <Bar dataKey="commits" name="Commits" fill="var(--accent)" shape={renderBar} activeBar
                isAnimationActive={!reducedMotion} animationDuration={350} animationBegin={0} />
            </BarChart>
          </ResponsiveContainer>
          <ChartTable caption={`Commits per ${unit}`} columns={[monthly ? "Month" : "Week of", "Commits"]} rows={bars.map((bar) => [bar.label, bar.commits])} />
          <div className="repo-activity__foot">
            <strong>{sampled ? "Sample data" : "Excludes merges"}</strong>
            <span>Tap or hover for exact counts</span>
          </div>
        </>
      )}
    </section>
  );
}

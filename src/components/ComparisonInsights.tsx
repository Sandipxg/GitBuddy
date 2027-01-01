import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { languageOverlap, radarAxes } from "../lib/insights";
import { languageColor } from "../lib/languageColors";
import type { GitHubProfile } from "../lib/types";
import { chartTooltipStyle } from "./chartStyles";
import ChartTable from "./ChartTable";

interface Props {
  first: GitHubProfile;
  second: GitHubProfile;
}

export default function ComparisonInsights({ first, second }: Props) {
  const axes = radarAxes(first, second);
  const overlap = languageOverlap(first, second);
  const nameA = first.user.login;
  const nameB = second.user.login;
  const shown = overlap.shared.slice(0, 6);
  const maxShare = Math.max(1, ...shown.flatMap((l) => [l.first, l.second]));

  return (
    <div className="compare-insights">
      <section className="compare-insight-card">
        <h3>Skill shape</h3>
        <p className="compare-insight-card__hint">
          Each axis is scaled so the stronger developer sets 100. Popularity, community and output are log-scaled.
        </p>
        <div className="compare-radar">
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={axes} outerRadius="72%">
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis dataKey="axis" tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar name={nameA} dataKey="first" stroke="var(--side-a)" fill="var(--side-a)" fillOpacity={0.25} isAnimationActive={false} />
              <Radar name={nameB} dataKey="second" stroke="var(--side-b)" fill="var(--side-b)" fillOpacity={0.25} isAnimationActive={false} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Tooltip contentStyle={chartTooltipStyle} />
            </RadarChart>
          </ResponsiveContainer>
          <ChartTable caption="Skill shape, scored 0 to 100" columns={["Skill", nameA, nameB]} rows={axes.map((a) => [a.axis, a.first, a.second])} />
        </div>
      </section>

      <section className="compare-insight-card">
        <div className="panel-title-row">
          <h3>Language overlap</h3>
          <span className="health-pill" title="Shared languages ÷ all languages used by either">
            {overlap.similarity.toFixed(0)}% similar
          </span>
        </div>
        {overlap.shared.length === 0 ? (
          <p className="empty-panel-message">No languages in common.</p>
        ) : (
          <ul className="lang-overlap">
            {shown.map((l) => (
              <li key={l.name}>
                <span className="lang-overlap__bar lang-overlap__bar--left">
                  <span style={{ width: `${(l.first / maxShare) * 100}%` }} />
                </span>
                <span className="lang-overlap__name">
                  <span className="lang-dot" style={{ backgroundColor: languageColor(l.name) }} />
                  {l.name}
                  <small>
                    {l.first.toFixed(0)}% · {l.second.toFixed(0)}%
                  </small>
                </span>
                <span className="lang-overlap__bar lang-overlap__bar--right">
                  <span style={{ width: `${(l.second / maxShare) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="lang-overlap__only">
          <div>
            <span>Only {nameA}</span>
            <p>{overlap.onlyFirst.slice(0, 8).join(", ") || "—"}</p>
          </div>
          <div>
            <span>Only {nameB}</span>
            <p>{overlap.onlySecond.slice(0, 8).join(", ") || "—"}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

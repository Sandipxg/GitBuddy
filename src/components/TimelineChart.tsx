import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { creationTimeline } from "../lib/analytics";
import type { GitHubRepo } from "../lib/types";
import { chartTooltipStyle } from "./chartStyles";
import ChartTable from "./ChartTable";

export default function TimelineChart({ repos }: { repos: GitHubRepo[] }) {
  if (repos.length === 0) return null;
  const data = creationTimeline(repos);

  if (data.length === 0) {
    return <p className="empty-panel-message">No timeline data available.</p>;
  }

  return (
    <div className="chart-card timeline-chart-card">
      <h3>Project Creation Timeline</h3>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.3} />
          <XAxis dataKey="year" stroke="var(--text-secondary)" tick={{ fill: "var(--text-secondary)", fontSize: 12 }} tickLine={false} />
          <YAxis
            stroke="var(--text-secondary)"
            tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "rgba(127, 127, 127, 0.08)" }} />
          <Bar dataKey="count" fill="var(--accent-blue)" radius={[4, 4, 0, 0]} name="Repos created" />
        </BarChart>
      </ResponsiveContainer>
      <ChartTable caption="Repositories created per year" columns={["Year", "Repositories"]} rows={data.map((d) => [d.year, d.count])} />
    </div>
  );
}

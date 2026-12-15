import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { languageStats } from "../lib/analytics";
import { languageColor } from "../lib/languageColors";
import type { GitHubRepo } from "../lib/types";
import { chartTooltipStyle } from "./chartStyles";

export default function LanguageChart({ repos }: { repos: GitHubRepo[] }) {
  if (repos.length === 0) return null;

  const languages = languageStats(repos).map((l, i) => ({ ...l, color: languageColor(l.name, i) }));

  if (languages.length === 0) {
    return <p className="empty-panel-message">No language data available.</p>;
  }

  return (
    <div className="language-analytics-card">
      <h3>Most Used Languages</h3>
      <div className="lang-analytics-content">
        <div className="lang-chart-wrapper">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={languages} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} innerRadius={50} paddingAngle={3}>
                {languages.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => [`${value} repos`, "Repositories"]} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="lang-list-wrapper">
          {languages.slice(0, 5).map((lang) => (
            <div key={lang.name} className="lang-list-item">
              <div className="lang-item-header">
                <span className="lang-name-label">
                  <span className="lang-dot" style={{ backgroundColor: lang.color }} />
                  {lang.name}
                </span>
                <span className="lang-percentage-label">
                  {lang.percentage.toFixed(1)}% ({lang.value})
                </span>
              </div>
              <div className="lang-progress-bar">
                <div className="lang-progress-fill" style={{ width: `${lang.percentage}%`, backgroundColor: lang.color }} />
              </div>
            </div>
          ))}
          {languages.length > 5 && (
            <p className="lang-more">+{languages.length - 5} more: {languages.slice(5).map((l) => l.name).join(", ")}</p>
          )}
        </div>
      </div>
    </div>
  );
}

import { auditRepos } from "../lib/analytics";
import type { GitHubRepo } from "../lib/types";

export default function RepoAuditPanel({ repos }: { repos: GitHubRepo[] }) {
  if (repos.length === 0) return null;
  const audit = auditRepos(repos);

  const metrics = [
    { label: "Original Projects", value: audit.originalityRate, color: "var(--accent-blue)", hint: "Repos that are not forks" },
    { label: "Documentation Rate", value: audit.documentationRate, color: "var(--purple)", hint: "Repos with a description" },
    { label: "Open Source Rate", value: audit.licenseRate, color: "var(--accent-green)", hint: "Repos with a licence" },
    { label: "Homepage Rate", value: audit.homepageRate, color: "var(--orange)", hint: "Repos with a homepage / live demo" },
  ];

  return (
    <div className="repo-audit-panel">
      <div className="panel-title-row">
        <h3>Repository Quality Audit</h3>
        <span className="health-pill" title="Average of the four rates below">
          Health {audit.healthScore.toFixed(0)}%
        </span>
      </div>

      <div className="audit-metrics-grid">
        {metrics.map((metric) => (
          <div key={metric.label} className="audit-metric-item" title={metric.hint}>
            <div className="audit-metric-header">
              <span>{metric.label}</span>
              <strong>{metric.value.toFixed(0)}%</strong>
            </div>
            <div
              className="audit-progress-bar"
              role="progressbar"
              aria-label={metric.label}
              aria-valuenow={Math.round(metric.value)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="audit-progress-fill" style={{ width: `${metric.value}%`, backgroundColor: metric.color }} />
            </div>
          </div>
        ))}
      </div>

      <div className="audit-stats-summary">
        <div className="audit-stat-box">
          <span>Avg Stars / Repo</span>
          <strong>{audit.avgStars.toFixed(1)}</strong>
        </div>
        <div className="audit-stat-box">
          <span>Avg Forks / Repo</span>
          <strong>{audit.avgForks.toFixed(1)}</strong>
        </div>
      </div>
    </div>
  );
}

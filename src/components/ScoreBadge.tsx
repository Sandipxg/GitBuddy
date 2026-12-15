import { getTier, tierProgress } from "../lib/analytics";
import { formatNumber } from "../lib/format";
import { TIER_COLORS } from "../lib/tierColors";

export default function ScoreBadge({ score }: { score: number }) {
  const tier = getTier(score);
  const color = TIER_COLORS[tier.id];
  const { next, progress } = tierProgress(score);

  return (
    <div className="score-badge" style={{ borderColor: color }}>
      <span className="score-badge__label">Developer score</span>
      <h3 style={{ color }}>{formatNumber(score)}</h3>
      <p style={{ color }}>{tier.name}</p>
      {next && (
        <div className="score-badge__progress" title={`${Math.round(progress * 100)}% of the way to ${next.name}`}>
          <span style={{ width: `${progress * 100}%`, background: color }} />
        </div>
      )}
      {next && <small className="score-badge__next">Next: {next.name} at {formatNumber(next.above + 1)}</small>}
    </div>
  );
}

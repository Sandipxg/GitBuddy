import { getTier, normalizedScore, tierProgress } from "../lib/analytics";
import { formatNumber } from "../lib/format";
import { TIER_COLORS } from "../lib/tierColors";
import AnimatedValue from "./AnimatedValue";

export default function ScoreBadge({ score }: { score: number }) {
  const tier = getTier(score);
  const color = TIER_COLORS[tier.id];
  const { next, progress } = tierProgress(score);
  const normalized = normalizedScore(score);

  return (
    <div className="score-badge" style={{ color }}>
      <span className="score-badge__label">Developer score</span>
      <h3 className="score-badge__value">
        <AnimatedValue value={normalized} duration={1.6} />
        <span className="score-badge__scale"> / 100</span>
      </h3>
      <span className="score-badge__raw">{formatNumber(score)} pts</span>
      <p className="score-badge__tier">{tier.name}</p>
      {next && (
        <div className="score-badge__progress" title={`${Math.round(progress * 100)}% of the way to ${next.name}`}>
          <span style={{ width: `${progress * 100}%`, background: "currentColor" }} />
        </div>
      )}
      {next && <small className="score-badge__next">Next: {next.name} at {formatNumber(next.above + 1)}</small>}
    </div>
  );
}

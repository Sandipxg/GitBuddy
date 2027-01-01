import { useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useExportableAvatarSrc } from "../hooks/useExportableAvatarSrc";
import { normalizedScore } from "../lib/analytics";
import { COMPARE_METRICS, compareValues, tally, winner, type Side } from "../lib/compare";
import { formatDate, formatNumber } from "../lib/format";
import type { GitHubProfile } from "../lib/types";
import ErrorState from "./ErrorState";
import ComparisonInsights from "./ComparisonInsights";

export interface ComparisonUsernames {
  first: string;
  second: string;
}

interface Props {
  usernames: ComparisonUsernames;
  onExportReady?: (ready: boolean) => void;
}

function ProfileSummary({
  profile,
  side,
  score,
  isOverallWinner,
  avatarSrc: src,
}: {
  avatarSrc: string;
  profile: GitHubProfile;
  side: Exclude<Side, "tie">;
  score: number;
  isOverallWinner: boolean;
}) {
  const { user } = profile;
  return (
    <div className={`compare-profile-summary ${side}`}>
      <div className="compare-profile-main">
        <img
          src={src}
          alt={`${user.login}'s avatar`}
          referrerPolicy="no-referrer"
          {...(/^https?:\/\//.test(src) ? { crossOrigin: "anonymous" as const } : {})}
        />
        <div>
          <span className="compare-profile-kicker">{side === "first" ? "Developer 1" : "Developer 2"}</span>
          <h3>{user.name || user.login}</h3>
          <a href={user.html_url} target="_blank" rel="noreferrer">
            @{user.login}
          </a>
        </div>
      </div>

      <p>{user.bio || "No bio available"}</p>

      <div className="compare-profile-stats">
        <span>
          <strong>{formatNumber(user.public_repos)}</strong>
          repos
        </span>
        <span>
          <strong>{formatNumber(user.followers)}</strong>
          followers
        </span>
        <span>
          <strong>{normalizedScore(score)} / 100</strong>
          <span className="compare-score-label">
            score<span className="compare-score-pts"> ({formatNumber(score)} pts)</span>
          </span>
        </span>
      </div>

      {isOverallWinner && <div className="compare-win-chip">Top score</div>}
    </div>
  );
}

export default function ComparisonMetrics({ usernames, onExportReady }: Props) {
  const first = useGithubProfile(usernames.first);
  const second = useGithubProfile(usernames.second);

  const avatarA = useExportableAvatarSrc(first.data?.user.avatar_url ?? "");
  const avatarB = useExportableAvatarSrc(second.data?.user.avatar_url ?? "");
  const ready = !!first.data && !!second.data && avatarA.exportReady && avatarB.exportReady;

  useEffect(() => {
    onExportReady?.(ready);
  }, [ready, onExportReady]);

  const computed = useMemo(() => {
    if (!first.data || !second.data) return null;
    const a = compareValues(first.data);
    const b = compareValues(second.data);
    return { a, b, overall: winner(a.score, b.score), tally: tally(a, b) };
  }, [first.data, second.data]);

  if (first.isPending || second.isPending) {
    return (
      <div className="comparison-metrics comparison-metrics--loading" role="group" aria-busy="true" aria-label="Loading comparison">
        <div className="skeleton"></div>
        <div className="skeleton"></div>
        <div className="skeleton"></div>
      </div>
    );
  }

  const error = first.error ?? second.error;
  if (error) {
    const who = first.error ? usernames.first : usernames.second;
    return (
      <div className="comparison-error-wrap">
        <p className="comparison-error-who">Problem loading @{who}</p>
        <ErrorState
          error={error}
          onRetry={() => {
            if (first.error) first.refetch();
            if (second.error) second.refetch();
          }}
        />
      </div>
    );
  }

  if (!first.data || !second.data || !computed) return null;
  const { a, b, overall } = computed;
  const nameA = first.data.user.login;
  const nameB = second.data.user.login;

  return (
    <motion.div
      className="comparison-metrics comparison-scoreboard"
      role="group"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="comparison-scoreboard-header">
        <div>
          <span className="section-eyebrow">Profile comparison</span>
          <h2>
            {nameA} vs {nameB}
          </h2>
          <p className="comparison-tally">
            {nameA} leads in {computed.tally.first} · {nameB} leads in {computed.tally.second}
            {computed.tally.tie > 0 && <> · {computed.tally.tie} tied</>}
          </p>
        </div>
        <div className="overall-result">
          <span>Winner</span>
          <strong>{overall === "tie" ? "Tie" : overall === "first" ? nameA : nameB}</strong>
        </div>
      </div>

      <div className="compare-summary-grid">
        <ProfileSummary profile={first.data} avatarSrc={avatarA.src} side="first" score={a.score} isOverallWinner={overall === "first"} />
        <div className="compare-vs-pill">VS</div>
        <ProfileSummary profile={second.data} avatarSrc={avatarB.src} side="second" score={b.score} isOverallWinner={overall === "second"} />
      </div>

      <div className="compare-table" aria-label="GitHub profile metrics">
        <div className="compare-table-head">
          <span>{nameA}</span>
          <span>Metric</span>
          <span>{nameB}</span>
        </div>

        {COMPARE_METRICS.map((metric) => {
          const value1 = a[metric.key];
          const value2 = b[metric.key];
          const isScore = metric.key === "score";
          const max = isScore ? 100 : Math.max(value1, value2, 1);
          const bar1 = isScore ? normalizedScore(value1) : value1;
          const bar2 = isScore ? normalizedScore(value2) : value2;
          const w = metric.key === "following" ? "tie" : winner(value1, value2);

          return (
            <div className={`compare-row ${"featured" in metric ? "compare-row--featured" : ""}`} key={metric.key}>
              <div className={`compare-value ${w === "first" ? "is-leader" : ""}`}>
                <strong title={isScore ? `${formatNumber(value1)} pts` : undefined}>
                  {isScore ? `${normalizedScore(value1)} / 100` : formatNumber(value1)}
                </strong>
                <div className="compare-bar compare-bar--left">
                  <span style={{ width: `${(bar1 / max) * 100}%` }}></span>
                </div>
              </div>

              <div className="compare-label">{metric.label}</div>

              <div className={`compare-value ${w === "second" ? "is-leader" : ""}`}>
                <strong title={isScore ? `${formatNumber(value2)} pts` : undefined}>
                  {isScore ? `${normalizedScore(value2)} / 100` : formatNumber(value2)}
                </strong>
                <div className="compare-bar compare-bar--right">
                  <span style={{ width: `${(bar2 / max) * 100}%` }}></span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ComparisonInsights first={first.data} second={second.data} />

      <div className="compare-timeline">
        <div>
          <span>Joined</span>
          <strong>{formatDate(first.data.user.created_at)}</strong>
          <small>{nameA}</small>
        </div>
        <div>
          <span>Profile updated</span>
          <strong>{formatDate(first.data.user.updated_at)}</strong>
          <small>{nameA}</small>
        </div>
        <div>
          <span>Joined</span>
          <strong>{formatDate(second.data.user.created_at)}</strong>
          <small>{nameB}</small>
        </div>
        <div>
          <span>Profile updated</span>
          <strong>{formatDate(second.data.user.updated_at)}</strong>
          <small>{nameB}</small>
        </div>
      </div>
    </motion.div>
  );
}

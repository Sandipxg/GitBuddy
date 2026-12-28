import { useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, Check, Copy } from "lucide-react";
import { Medal, Shape } from "./Medal";
import { partValue } from "./partValue";
import { formatNumber } from "../../lib/format";
import {
  BADGE_FAMILIES,
  LEAGUE_COLORS,
  LEAGUE_ICONS,
  LEAGUE_LABELS,
  LEAGUE_MIN,
  LEVEL_TITLES,
  TIER_NAMES,
  badgeProgress,
  contributionsForLevel,
  nextLeague,
  pulseBreakdown,
  readmeSnippet,
  tierStates,
  type CheckResult,
  type RankedEntry,
} from "../../lib/leaderboard";

/* Pieces of a ranked developer's card: shared by My Profile and the leaderboard. */

export function Movement({ result }: { result: CheckResult }) {
  const moved = result.previousRank === null ? null : result.previousRank - result.entry.rank;
  return (
    <p className="lb-me__status" role="status">
      {result.previousRank === null ? "You're on the board!" : "Rank updated"}
      {moved !== null && moved !== 0 && (
        <span className={moved > 0 ? "lb-up" : "lb-down"}>
          {moved > 0 ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />}
          {Math.abs(moved)} {Math.abs(moved) === 1 ? "place" : "places"}
        </span>
      )}
      <span className="lb-me__left">
        {result.checksLeft} {result.checksLeft === 1 ? "check" : "checks"} left today
      </span>
    </p>
  );
}

export function ReadmeEmbed({ login }: { login: string }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [copied, setCopied] = useState(false);
  const snippet = readmeSnippet(login, theme);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the text stays selectable */
    }
  };
  return (
    <details className="lb-embed">
      <summary>Add this card to your GitHub README</summary>
      <div className="lb-embed__head">
        <div className="lb-embed__theme" role="group" aria-label="Card theme">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} type="button" className={theme === t ? "is-on" : ""} aria-pressed={theme === t} onClick={() => setTheme(t)}>
              {t === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </div>
      <img
        className="lb-embed__preview"
        src={`/api/card?user=${encodeURIComponent(login)}${theme === "light" ? "&theme=light" : ""}`}
        alt={`GitBuddy rank card for @${login}`}
        width={480}
        loading="lazy"
      />
      <div className="lb-embed__code">
        <code>{snippet}</code>
        <button type="button" className="btn btn--sm" onClick={() => void copy()}>
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="lb-embed__hint">Paste it into your profile README (the repo named after your username). It updates every time you check your rank.</p>
    </details>
  );
}

export function LevelBar({ entry }: { entry: RankedEntry }) {
  const from = contributionsForLevel(entry.level);
  const to = contributionsForLevel(entry.level + 1);
  const pct = Math.max(0, Math.min(100, ((entry.contributions - from) / (to - from)) * 100));
  const nextTitle = LEVEL_TITLES.find((t) => t.from > entry.level);
  return (
    <div className="lb-me__level">
      <div className="lb-me__levelhead">
        <span>
          <strong>{entry.title}</strong> · Level {entry.level}
        </span>
        <span>
          {formatNumber(Math.max(0, to - entry.contributions))} contributions to level {entry.level + 1}
        </span>
      </div>
      <span className="lb-bar" role="presentation">
        <i style={{ width: `${pct}%` }} />
      </span>
      {nextTitle && (
        <small>
          Next title: <strong>{nextTitle.title}</strong> at level {nextTitle.from}
        </small>
      )}
    </div>
  );
}

export function PulseCard({ entry }: { entry: RankedEntry }) {
  const next = nextLeague(entry.score);
  const parts = pulseBreakdown(entry);
  const color = LEAGUE_COLORS[entry.league];
  const lo = LEAGUE_MIN[entry.league];
  const leaguePct = next ? ((entry.score - lo) / (next.min - lo)) * 100 : 100;
  return (
    <div className="lb-pulse">
      <div className="lb-pulse__head">
        <div>
          <span>Pulse</span>
          <strong>
            {entry.score.toFixed(1)}
            <small> / 100</small>
          </strong>
        </div>
        <span className="lb-tier lb-tier--pill" style={{ "--lg": color } as CSSProperties}>
          <Shape name={LEAGUE_ICONS[entry.league]} size={14} />
          {LEAGUE_LABELS[entry.league]} league
        </span>
      </div>
      <span className="lb-bar lb-bar--league" role="presentation" style={{ "--lg": color } as CSSProperties}>
        <i style={{ width: `${Math.max(2, Math.min(100, leaguePct))}%` }} />
      </span>
      <small className="lb-pulse__next">
        {next ? (
          <>
            <strong>{next.gap.toFixed(1)}</strong> Pulse to {LEAGUE_LABELS[next.league]}
          </>
        ) : (
          "Top league. Keep it up!"
        )}
      </small>
      <ul className="lb-parts" aria-label="Pulse breakdown">
        {parts.map((p) => (
          <li key={p.label}>
            <span className="lb-parts__label">
              {p.label}
              <small>{partValue(p.label, p.value)}</small>
            </span>
            <span className="lb-bar" role="presentation">
              <i style={{ width: `${(p.earned / p.points) * 100}%` }} />
            </span>
            <span className="lb-parts__pts">
              {p.earned.toFixed(1)}
              <small>/{p.points}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BadgeGrid({ entry, size = 46, className = "" }: { entry: RankedEntry | null; size?: number; className?: string }) {
  const progress = entry ? badgeProgress({ stats: entry, rank: entry.rank, joinOrder: entry.joinOrder }) : null;
  const earned = progress?.filter((p) => p.earned).length ?? 0;
  return (
    <div className={`lb-bgrid ${className}`.trim()}>
      <h3>
        Badges <span>{progress ? `${earned} of ${BADGE_FAMILIES.length} earned` : `${BADGE_FAMILIES.length} to earn`}</span>
      </h3>
      <ul>
        {BADGE_FAMILIES.map((f, i) => {
          const p = progress?.[i];
          const b = p?.earned ?? null;
          const tip = b
            ? `${TIER_NAMES[b.tier]} · ${b.label}: ${b.description}`
            : `Locked: ${f.how}`;
          return (
            <li key={f.id} className={b ? "is-earned" : "is-locked"} title={tip}>
              <Medal id={f.id} icon={f.icon} tier={b?.tier ?? 1} locked={!b} size={size} label={tip} />
              <span className="lb-bgrid__text">
                <strong>{b ? b.label : f.name}</strong>
                <small>
                  {p?.next
                    ? f.lowerIsBetter
                      ? `Reach the top ${p.next.threshold} for ${TIER_NAMES[p.next.tier]}`
                      : `${formatNumber(p.value ?? 0)} / ${formatNumber(p.next.threshold)} ${f.unit} for ${TIER_NAMES[p.next.tier]}`
                    : b
                      ? `${TIER_NAMES[b.tier]} · maxed`
                      : f.id === "founder"
                        ? "The first 100 spots are taken"
                        : `Bronze at ${f.label(f.thresholds[0])}`}
                </small>
                {p?.next && (
                  <span className="lb-bar lb-bar--thin" role="presentation">
                    <i style={{ width: `${p.progress * 100}%` }} />
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}


/**
 * Every badge with all its tiers as separate medals: earned tiers in colour,
 * locked ones in black and white. Hover (or focus) a medal for its name and
 * when it unlocks.
 */
export function BadgeShelf({ entry }: { entry: RankedEntry }) {
  const families = tierStates({ stats: entry, rank: entry.rank, joinOrder: entry.joinOrder });
  const earned = families.reduce((s, f) => s + f.tiers.filter((t) => t.earned).length, 0);
  const total = families.reduce((s, f) => s + f.tiers.length, 0);
  return (
    <div className="shelf">
      <h3>
        Badges <span>{earned} of {total} medals unlocked</span>
      </h3>
      <ul className="shelf__families">
        {families.map(({ family: f, tiers }) => {
          const got = tiers.filter((t) => t.earned).length;
          return (
            <li key={f.id} className="shelf__family">
              <div className="shelf__head">
                <strong>{f.name}</strong>
                <span>
                  {got}/{tiers.length}
                </span>
              </div>
              <ul className="shelf__tiers">
                {tiers.map((t) => {
                  const tip = `${TIER_NAMES[t.tier]} · ${t.label}: ${t.earned ? `unlocked. ${t.unlock}` : t.unlock}`;
                  return (
                    <li key={t.tier} className={t.earned ? "is-earned" : "is-locked"} tabIndex={0} aria-label={tip}>
                      <Medal id={f.id} icon={f.icon} tier={t.tier} size={58} />
                      <small>{TIER_NAMES[t.tier]}</small>
                      <span className="shelf__tip" aria-hidden>
                        <b>
                          {TIER_NAMES[t.tier]} · {t.label}
                        </b>
                        {t.earned ? `Unlocked: ${t.unlock}` : t.unlock}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

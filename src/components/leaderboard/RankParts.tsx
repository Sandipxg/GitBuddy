import { useState, type CSSProperties, useId } from "react";
import BadgeDetails from "./BadgeDetails";
import { useBadgeDialog } from "./badgeDialog";
import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { Medal, Shape } from "./Medal";
import { partValue } from "./partValue";
import { formatDate, formatNumber } from "../../lib/format";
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
  type BadgeAward,
  type BadgeId,
  type BadgeTier,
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
      {result.newBadges.map((b) => (
        <span className="lb-up" key={b.id}>
          <Medal id={b.id} icon={b.icon} tier={b.tier} size={26} />
          New badge: {TIER_NAMES[b.tier]} · {b.label}
        </span>
      ))}
      <span className="lb-me__left">
        {result.checksLeft} {result.checksLeft === 1 ? "check" : "checks"} left today
      </span>
    </p>
  );
}

function GitHubMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.7 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 0 4.6-2.8 5.6-5.5 5.9.5.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z" />
    </svg>
  );
}

/** One click: copies the README snippet for the card shown above. */
export function AddToGitHubButton({ login, theme }: { login: string; theme: "dark" | "light" }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const snippet = readmeSnippet(login, theme);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setState("copied");
      setTimeout(() => setState((s) => (s === "copied" ? "idle" : s)), 4000);
    } catch {
      setState("manual");
    }
  };
  return (
    <>
      <button type="button" className="pdf-export-btn me-social me-social--gh" onClick={() => void copy()}>
        {state === "copied" ? <Check size={16} aria-hidden /> : <GitHubMark />}
        {state === "copied" ? "Copied" : "Add on your GitHub"}
      </button>
      {state !== "idle" && (
        <div className="me-readme" role="status">
          {state === "copied" ? (
            <p>Copied. Paste it into your profile README (the repo named after your username); the card updates every time you check your rank.</p>
          ) : (
            <>
              <p>Copy this into your profile README (the repo named after your username):</p>
              <code>{snippet}</code>
            </>
          )}
        </div>
      )}
    </>
  );
}

function progressProps(label: string, percent: number) {
  return {
    role: "progressbar",
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": Math.max(0, Math.min(100, Math.round(percent))),
  };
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
      <span className="lb-bar" {...progressProps(`Level ${entry.level} progress`, pct)}>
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
        <span
          className="lb-tier lb-tier--pill"
          style={{ "--lg": color, "--lg-text": `var(--league-${entry.league}-text)` } as CSSProperties}
        >
          <Shape name={LEAGUE_ICONS[entry.league]} size={14} />
          {LEAGUE_LABELS[entry.league]} league
        </span>
      </div>
      <span className="lb-bar lb-bar--league" {...progressProps(next ? `Progress to ${LEAGUE_LABELS[next.league]} league` : "Top league progress", leaguePct)} style={{ "--lg": color } as CSSProperties}>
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
            <span className="lb-bar" {...progressProps(`Pulse: ${p.label}`, p.points > 0 ? (p.earned / p.points) * 100 : 0)}>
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
  const dialog = useBadgeDialog<BadgeId>();
  const shown = progress?.find((p) => p.family.id === dialog.target)?.earned ?? undefined;
  const uid = useId();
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
              <button
                type="button"
                data-trigger={`grid-${f.id}`}
                aria-haspopup="dialog"
                aria-describedby={p?.next ? `${uid}-${f.id}` : undefined}
                aria-label={`${b ? tip : `${f.name}. ${progress ? tip : f.how}`}, details`}
                onClick={(e) => dialog.open(f.id, e.currentTarget)}
              >
                <Medal id={f.id} icon={f.icon} tier={b?.tier ?? 1} locked={!b} size={size} />
                <span className="lb-bgrid__text">
                  <strong>{b ? b.label : f.name}</strong>
                  <small id={`${uid}-${f.id}`}>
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
                    <span className="lb-bar lb-bar--thin" {...progressProps(`${f.name} progress to ${TIER_NAMES[p.next.tier]}`, p.progress * 100)}>
                      <i style={{ width: `${p.progress * 100}%` }} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <BadgeDetails
        open={!!dialog.target}
        selection={dialog.target && { id: dialog.target, tier: shown?.tier ?? (dialog.target === "founder" ? 3 : 1), badge: shown, entry: entry ?? undefined }}
        onClose={dialog.close}
      />
    </div>
  );
}


/**
 * Every badge with all its tiers as separate medals: earned tiers in colour,
 * lapsed ones in colour without a tile, locked ones in black and white.
 * Hover (or focus) a medal for its name and when it unlocks; press it for the
 * full details.
 */
export function BadgeShelf({ entry, awards }: { entry: RankedEntry; awards?: BadgeAward[] | null }) {
  const families = tierStates({ stats: entry, rank: entry.rank, joinOrder: entry.joinOrder });
  const earned = families.reduce((s, f) => s + f.tiers.filter((t) => t.earned).length, 0);
  const total = families.reduce((s, f) => s + f.tiers.length, 0);
  const dialog = useBadgeDialog<{ id: BadgeId; tier: BadgeTier }>();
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
                  const award = awards?.find((a) => a.id === f.id && a.tier === t.tier);
                  const when = award?.earnedAt ? `Earned on ${formatDate(award.earnedAt)}` : award && !t.earned ? "Earned before" : null;
                  const tip = `${TIER_NAMES[t.tier]} · ${t.label}: ${t.earned ? `unlocked. ${t.unlock}` : t.unlock}${when ? `. ${when}` : ""}`;
                  const state = t.earned ? "is-earned" : award ? "is-lapsed" : "is-locked";
                  return (
                    <li key={t.tier} className={state}>
                      <button
                        type="button"
                        className={state}
                        data-trigger={`shelf-${f.id}-${t.tier}`}
                        aria-haspopup="dialog"
                        aria-label={tip}
                        onClick={(e) => dialog.open({ id: f.id, tier: t.tier }, e.currentTarget)}
                      >
                        <Medal id={f.id} icon={f.icon} tier={t.tier} size={58} />
                        <small>{TIER_NAMES[t.tier]}</small>
                      </button>
                      <span className="shelf__tip" aria-hidden>
                        <b>
                          {TIER_NAMES[t.tier]} · {t.label}
                        </b>
                        {t.earned ? `Unlocked: ${t.unlock}` : t.unlock}
                        {when && <span>{when}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
      <BadgeDetails open={!!dialog.target} selection={dialog.target && { ...dialog.target, entry }} onClose={dialog.close} />
    </div>
  );
}

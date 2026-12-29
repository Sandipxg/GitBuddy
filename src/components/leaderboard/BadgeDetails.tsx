import { useEffect, useRef, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, Lock } from "lucide-react";
import Modal from "../Modal";
import { Medal } from "./Medal";
import { revealBadge } from "./badgeDialog";
import { formatNumber } from "../../lib/format";
import { navigate } from "../../lib/router";
import {
  BADGE_FAMILIES,
  TIER_NAMES,
  badgeProgress,
  tierStates,
  type Badge,
  type BadgeFamily,
  type BadgeId,
  type BadgeTier,
  type RankedEntry,
} from "../../lib/leaderboard";

export interface BadgeSelection {
  id: BadgeId;
  /** The tier to describe. */
  tier: BadgeTier;
  /** The badge as the board shows it, when the developer holds it. */
  badge?: Badge;
  /** Whose progress to show; left out for the guide's generic tiers. */
  entry?: RankedEntry;
}

interface Props {
  open: boolean;
  selection: BadgeSelection | null;
  /** The badges behind a row's "+N", listed while nothing is selected. */
  list?: Badge[];
  onSelect?: (id: BadgeId) => void;
  /** Returns from a badge to the list. */
  onBack?: () => void;
  onClose: () => void;
}

export default function BadgeDetails({ open, selection, list, onSelect, onBack, onClose }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const shownId = selection?.id ?? null;
  const previousId = useRef<BadgeId | null | undefined>(undefined);

  // Switching between the list and a badge removes the focused button: move focus along.
  useEffect(() => {
    const previous = previousId.current;
    previousId.current = open ? shownId : undefined;
    if (!open || previous === undefined || previous === shownId) return;
    const selector = shownId ? ".bd__back" : `[data-badge="${previous}"]`;
    (body.current?.querySelector<HTMLElement>(selector) ?? body.current?.querySelector<HTMLElement>("button, a"))?.focus();
  }, [open, shownId]);

  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  if (!open) return null;

  // In a portal: rows and the guide use CSS containment, which would trap a fixed backdrop.
  return createPortal(
    <Modal open title={selection ? "Badge details" : "More badges"} onClose={onClose} className="bd">
      <div ref={body} className="bd__body">
        {selection ? (
          <>
            {onBack && (
              <button type="button" className="bd__back" onClick={onBack}>
                <ArrowLeft size={15} aria-hidden /> Back to more badges
              </button>
            )}
            <Details key={`${selection.id}-${selection.tier}`} {...selection} onClose={onClose} />
          </>
        ) : (
          <ul className="bd__list">
            {list?.map((b) => (
              <li key={b.id}>
                <button type="button" data-badge={b.id} onClick={() => onSelect?.(b.id)}>
                  <Medal id={b.id} icon={b.icon} tier={b.tier} size={40} />
                  <span>
                    <strong>{b.label}</strong>
                    <small>{TIER_NAMES[b.tier]}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>,
    document.body,
  );
}

function Details({ id, tier, badge, entry, onClose }: BadgeSelection & { onClose: () => void }) {
  const family = BADGE_FAMILIES.find((f) => f.id === id);
  if (!family) {
    // A badge this build doesn't know (a newer server): show what the board sent.
    if (!badge) return null;
    return (
      <div className="bd__hero">
        <Medal id={id} icon={badge.icon} tier={tier} size={112} />
        <h3>{badge.label}</h3>
        <p className="bd__tier">{TIER_NAMES[tier]}</p>
        <Status earned />
        {badge.description && <p>{badge.description}</p>}
      </div>
    );
  }

  const context = entry && { stats: entry, rank: entry.rank, joinOrder: entry.joinOrder };
  const single = family.thresholds.length === 1;
  const index = single ? 0 : tier - 1;
  const threshold = family.thresholds[index];
  const label = family.label(threshold);
  const state = context && tierStates(context).find((f) => f.family.id === id)?.tiers[index];
  const earned = state ? state.earned || !!badge : null;
  const requirement = state ? (state.earned || !badge ? state.unlock : badge.description || label) : requirementText(family, threshold);

  const anchor = `badge-${id}-${tier}`;
  const openGuide = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onClose();
    navigate(`/docs#${anchor}`, { scroll: false });
    revealBadge(anchor);
  };

  return (
    <>
      <div className="bd__hero">
        <Medal id={id} icon={family.icon} tier={tier} locked={earned === false} size={112} />
        <h3>{family.name}</h3>
        <p className="bd__tier">
          {single ? "Single-tier badge" : TIER_NAMES[tier]} · {label}
        </p>
        {earned !== null && <Status earned={earned} />}
      </div>
      <p>{family.how}</p>
      <dl className="bd__facts">
        <dt>{earned === null ? "Requirement" : earned ? "What it took" : "How to unlock"}</dt>
        <dd>{requirement}</dd>
      </dl>
      <NextTier family={family} index={index} earned={earned} context={context} />
      <a className="bd__guide" href={`/docs#${anchor}`} onClick={openGuide}>
        View in badge guide <ArrowRight size={15} aria-hidden />
      </a>
    </>
  );
}

function Status({ earned }: { earned: boolean }) {
  return (
    <p className={`bd__status${earned ? " is-earned" : ""}`}>
      {earned ? <Check size={14} aria-hidden /> : <Lock size={14} aria-hidden />}
      {earned ? "Earned" : "Locked"}
    </p>
  );
}

/** A tier's requirement when there is nobody to measure it against. */
function requirementText(family: BadgeFamily, threshold: number): string {
  const label = family.label(threshold);
  if (label.includes(formatNumber(threshold))) return label;
  return family.lowerIsBetter ? `${label} (top ${threshold})` : `${label} (${formatNumber(threshold)} ${family.unit})`;
}

/** The tier to aim for: a locked tier itself, otherwise the next one up. */
function NextTier({
  family,
  index,
  earned,
  context,
}: {
  family: BadgeFamily;
  index: number;
  earned: boolean | null;
  context?: Parameters<typeof badgeProgress>[0];
}) {
  const single = family.thresholds.length === 1;
  const progress = context && badgeProgress(context).find((p) => p.family.id === family.id);

  let target: { tier: BadgeTier; threshold: number } | null = null;
  if (!context) {
    const threshold = family.thresholds[index + 1];
    if (threshold !== undefined) target = { tier: (index + 2) as BadgeTier, threshold };
  } else if (earned === false) {
    // Founder spots can't be earned later, so there is nothing to progress towards.
    if (family.id !== "founder") target = { tier: (single ? 3 : index + 1) as BadgeTier, threshold: family.thresholds[index] };
  } else {
    target = progress?.next ?? null;
  }

  if (!target) {
    if (earned === false) return null;
    return <p className="bd__max">{single ? "There are no further tiers." : "Top tier: there is nothing higher to reach."}</p>;
  }

  const heading = `${earned === false ? "Progress to" : "Next tier:"} ${TIER_NAMES[target.tier]}`;
  const value = progress?.value;
  const known = typeof value === "number" && Number.isFinite(value);

  return (
    <div className="bd__next">
      <h4>{heading}</h4>
      {!context ? (
        <p>{requirementText(family, target.threshold)}</p>
      ) : family.lowerIsBetter ? (
        <p>
          {known && `You're #${formatNumber(value)}. `}Reach the top {target.threshold}.
        </p>
      ) : known ? (
        <>
          <span
            className="lb-bar"
            role="progressbar"
            aria-label={heading}
            aria-valuemin={0}
            aria-valuemax={target.threshold}
            aria-valuenow={Math.max(0, Math.min(value, target.threshold))}
            aria-valuetext={`${formatNumber(value)} of ${formatNumber(target.threshold)} ${family.unit}`}
          >
            <i style={{ width: `${Math.max(0, Math.min(100, (value / target.threshold) * 100))}%` }} />
          </span>
          <p aria-hidden>
            {formatNumber(value)} / {formatNumber(target.threshold)} {family.unit}
          </p>
        </>
      ) : (
        <p>{requirementText(family, target.threshold)}</p>
      )}
    </div>
  );
}

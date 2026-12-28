import { createElement, type CSSProperties } from "react";
import { ICONS, type IconName } from "../../server/icons";
import type { BadgeTier } from "../../lib/leaderboard";

/** A Lucide shape from the shared icon set (also used by the README card). */
export function Shape({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {ICONS[name].map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

/**
 * A round badge medal: the badge's icon in a bronze, silver or gold ring,
 * or a grey dashed ring when locked.
 */
export function Medal({
  icon,
  tier,
  locked = false,
  size = 36,
  label,
}: {
  icon: IconName;
  tier: BadgeTier;
  locked?: boolean;
  size?: number;
  /** Accessible name and tooltip; without it the medal is decorative. */
  label?: string;
}) {
  return (
    <span
      className={`bm bm--t${tier}${locked ? " is-locked" : ""}`}
      style={{ "--bm": `${size}px` } as CSSProperties}
      title={label}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Shape name={icon} size={Math.round(size * 0.5)} />
      {!locked && size >= 30 && <i className="bm__tier" aria-hidden>{"I".repeat(tier)}</i>}
    </span>
  );
}

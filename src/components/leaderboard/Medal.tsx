import { createElement, useEffect, useId, useMemo, useRef, useState } from "react";
import { ICONS, type IconName } from "../../server/icons";
import { patchSvg } from "../../server/patch";
import type { BadgeIcon, BadgeId, BadgeTier } from "../../lib/leaderboard";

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
 * A badge as an embroidered patch (D-023): bronze, silver, gold or legendary,
 * or a stitched outline when locked. The SVG comes from the same function as
 * the README card. It is built from fixed shapes only, never user text.
 */
export function Medal({
  id,
  icon,
  tier,
  locked = false,
  size = 36,
  label,
}: {
  id: BadgeId;
  icon: BadgeIcon;
  tier: BadgeTier;
  locked?: boolean;
  size?: number;
  /** Accessible name and tooltip; without it the patch is decorative. */
  label?: string;
}) {
  const uid = `bp${useId()}`;
  const ref = useRef<HTMLSpanElement>(null);
  const isLegendary = !locked && tier === 4;
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !isLegendary || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([entry]) => {
      setPaused(!entry.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [isLegendary]);

  const html = useMemo(() => patchSvg({ id, icon, tier, locked, size, uid, title: label }), [id, icon, tier, locked, size, uid, label]);
  return (
    <span
      ref={ref}
      className={`bp bp--t${locked ? 0 : tier}${isLegendary && paused ? " bp--paused" : ""}`}
      style={{ width: size, height: size }}
      title={label}
      // Markup from patchSvg: fixed shapes and an escaped title, never user HTML.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

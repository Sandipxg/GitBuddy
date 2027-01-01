import { motion } from "motion/react";

export type BuddyPose = "wave" | "cheer" | "dance" | "think" | "point" | "sleep";

export interface BuddySpot {
  pose: BuddyPose;
  /** Position inside the story, in percent of its width and height. */
  x: number;
  y: number;
  say?: string;
}

/**
 * Bit, GitBuddy's mascot: a contribution square with a face. Walks to a new
 * spot on every slide, changes pose and says something about the numbers.
 */
function BitSvg({ pose }: { pose: BuddyPose }) {
  const asleep = pose === "sleep";
  return (
    <svg className="bit__svg" viewBox="0 0 100 112" aria-hidden>
      <ellipse className="bit__shadow" cx="50" cy="106" rx="26" ry="5" fill="rgba(0,0,0,0.25)" />
      <g className="bit__legs">
        <rect className="bit__leg bit__leg--l" x="34" y="84" width="10" height="16" rx="5" fill="#e0431a" stroke="#141418" strokeWidth="2.5" />
        <rect className="bit__leg bit__leg--r" x="56" y="84" width="10" height="16" rx="5" fill="#e0431a" stroke="#141418" strokeWidth="2.5" />
      </g>
      <g className="bit__body">
        <g className="bit__arm bit__arm--l">
          <rect x="4" y="48" width="18" height="9" rx="4.5" fill="#e0431a" stroke="#141418" strokeWidth="2.5" />
        </g>
        <g className="bit__arm bit__arm--r">
          <rect x="78" y="48" width="18" height="9" rx="4.5" fill="#e0431a" stroke="#141418" strokeWidth="2.5" />
        </g>
        <line className="bit__antenna" x1="50" y1="16" x2="50" y2="5" stroke="#141418" strokeWidth="3" strokeLinecap="round" />
        <rect className="bit__bulb" x="44" y="0" width="12" height="12" rx="3.5" fill="#39d353" stroke="#141418" strokeWidth="2.5" />
        <rect className="bit__shell" x="16" y="14" width="68" height="74" rx="20" fill="#ff5b1f" stroke="#141418" strokeWidth="3.5" />
        <rect className="bit__shine" x="24" y="20" width="26" height="8" rx="4" fill="rgba(255,255,255,0.35)" />
        <g className="bit__grid" fill="rgba(255,255,255,0.3)">
          <rect x="24" y="66" width="9" height="9" rx="2" />
          <rect x="36" y="66" width="9" height="9" rx="2" />
          <rect x="55" y="66" width="9" height="9" rx="2" />
          <rect x="67" y="66" width="9" height="9" rx="2" />
        </g>
        {asleep ? (
          <g className="bit__eyes bit__eyes--shut" fill="none" stroke="#16161d" strokeWidth="3" strokeLinecap="round">
            <path d="M31 45q6 5 12 0" />
            <path d="M57 45q6 5 12 0" />
          </g>
        ) : (
          <g className="bit__eyes">
            <ellipse cx="37" cy="44" rx="7" ry="8.5" fill="#fff" />
            <ellipse cx="63" cy="44" rx="7" ry="8.5" fill="#fff" />
            <circle className="bit__pupil" cx="38.5" cy="45.5" r="4" fill="#16161d" />
            <circle className="bit__pupil" cx="64.5" cy="45.5" r="4" fill="#16161d" />
          </g>
        )}
        <circle className="bit__cheek" cx="27" cy="55" r="4" fill="#ffb3c1" opacity="0.85" />
        <circle className="bit__cheek" cx="73" cy="55" r="4" fill="#ffb3c1" opacity="0.85" />
        <path className="bit__mouth" fill="none" stroke="#16161d" strokeWidth="3" strokeLinecap="round" d={pose === "think" ? "M44 58h12" : asleep ? "M46 58q4 3 8 0" : "M42 56q8 9 16 0"} />
      </g>
      {asleep && (
        <g className="bit__zzz" fill="#141418" fontWeight="800" fontSize="12">
          <text x="80" y="20">z</text>
          <text x="88" y="10">z</text>
        </g>
      )}
    </svg>
  );
}

export default function Buddy({ spot, animate = true }: { spot: BuddySpot; animate?: boolean }) {
  const style = { left: `${spot.x}%`, top: `${spot.y}%` };
  return (
    <motion.div
      className={`bit bit--${spot.pose}${animate ? "" : " bit--still"}`}
      initial={false}
      animate={style}
      style={animate ? undefined : style}
      transition={{ type: "spring", stiffness: 70, damping: 14 }}
      aria-hidden
    >
      {spot.say && (
        <motion.span
          key={spot.say}
          className={`bit__say bit__say--side${spot.x > 55 ? " bit__say--left" : ""}`}
          initial={animate ? { opacity: 0, scale: 0.6 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: animate ? 0.55 : 0, type: "spring", stiffness: 260, damping: 18 }}
        >
          {spot.say}
        </motion.span>
      )}
      <BitSvg pose={spot.pose} />
    </motion.div>
  );
}

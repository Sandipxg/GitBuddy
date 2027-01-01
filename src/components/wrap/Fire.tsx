import type { CSSProperties } from "react";

const FLAME = "M50 4C62 26 86 40 86 70a36 36 0 0 1-72 0c0-14 8-24 14-30 0 10 4 18 12 22C38 44 40 22 50 4Z";

/** A big flame: three layers flickering at different speeds, glowing orange. */
export function FireIcon({ size = 120 }: { size?: number }) {
  return (
    <span className="fire-icon" style={{ width: size, height: size * 1.1 } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 100 110">
        <defs>
          <linearGradient id="fi-outer" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff2d00" />
            <stop offset="1" stopColor="#ff8a00" />
          </linearGradient>
          <linearGradient id="fi-mid" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff6a00" />
            <stop offset="1" stopColor="#ffc400" />
          </linearGradient>
          <linearGradient id="fi-core" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff3b0" />
            <stop offset="1" stopColor="#ffe066" />
          </linearGradient>
        </defs>
        <path className="fire-icon__outer" d={FLAME} fill="url(#fi-outer)" stroke="#141418" strokeWidth="4" strokeLinejoin="round" />
        <g transform="translate(18 26) scale(0.64)">
          <path className="fire-icon__mid" d={FLAME} fill="url(#fi-mid)" stroke="#141418" strokeWidth="5" strokeLinejoin="round" />
        </g>
        <g transform="translate(31 50) scale(0.38)">
          <path className="fire-icon__core" d={FLAME} fill="url(#fi-core)" />
        </g>
      </svg>
    </span>
  );
}

const TONGUE_FILL = ["#ff5a1f", "#ffb000", "#ff7a1a", "#ffd84a"];

const TONGUES = [
  [0, 0.55, 1.1],
  [9, 0.8, 0.9],
  [18, 0.62, 1.3],
  [27, 0.95, 1.0],
  [36, 0.7, 1.2],
  [45, 1, 0.95],
  [54, 0.75, 1.15],
  [63, 0.9, 1.05],
  [72, 0.6, 1.25],
  [81, 0.85, 0.9],
  [90, 0.58, 1.2],
];

/** A wall of flames along the bottom of the slide, so the whole card looks like it is burning. */
export function FireWall() {
  return (
    <div className="fire-wall" aria-hidden>
      {TONGUES.map(([left, h, d], i) => (
        <span key={i} className="fire-wall__tongue" style={{ left: `${left - 4}%`, "--h": h, "--d": `${d}s`, "--delay": `${-i * 0.23}s` } as CSSProperties}>
          <svg viewBox="0 0 100 110" preserveAspectRatio="none">
            <path d={FLAME} fill={TONGUE_FILL[i % TONGUE_FILL.length]} stroke="#141418" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        </span>
      ))}
    </div>
  );
}

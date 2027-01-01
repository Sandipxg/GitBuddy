import type { CSSProperties } from "react";
import { FireWall } from "./Fire";

/** What happens behind a slide on the paper theme. */
export type DecoKind = "plain" | "burst" | "fire" | "confetti" | "crowd";

/** Deterministic 0..1 values, so the same slide always looks the same. */
const r = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const SQUARE_COLORS = ["#ff5a1f", "#ffd84a", "#39d353", "#7c4ae6", "#4cc9f0"];
const CONFETTI = ["#ff5a1f", "#ffd84a", "#39d353", "#7c4ae6", "#141418"];

/** Outlined contribution squares drifting around the edges of the card. */
function Squares({ salt }: { salt: number }) {
  // Corners and edges only, so they never sit on the text.
  const spots: [number, number][] = [
    [62, 16], [88, 19], [-2, 38], [96, 48], [-1, 66], [22, 83], [58, 85], [95, 76],
  ];
  return (
    <>
      {spots.map(([x, y], i) => (
        <i
          key={i}
          className="wp-square"
          style={{
            left: `${x + (r(i, salt) - 0.5) * 3}%`,
            top: `${y + (r(i, salt + 1) - 0.5) * 3}%`,
            background: SQUARE_COLORS[(i + salt) % SQUARE_COLORS.length],
            "--s": `${12 + r(i, salt + 2) * 12}px`,
            "--rot": `${(r(i, salt + 3) - 0.5) * 40}deg`,
            "--d": `${3 + r(i, salt + 4) * 3}s`,
            "--delay": `${-r(i, salt + 5) * 4}s`,
          } as CSSProperties}
        />
      ))}
    </>
  );
}

const CROWD = ["#ff5a1f", "#ffd84a", "#39d353", "#7c4ae6", "#4cc9f0", "#ff8aa0", "#ffb000", "#39d353", "#ff5a1f", "#7c4ae6", "#ffd84a"];

/** A crowd of paper people along the bottom, some waving. */
function Crowd() {
  return (
    <div className="wp-crowd">
      {CROWD.map((c, i) => (
        <span
          key={i}
          className={`wp-person${i % 3 === 1 ? " wp-person--wave" : ""}`}
          style={{ left: `${-3 + i * 9.6}%`, "--h": `${0.78 + r(i, 7) * 0.32}`, "--delay": `${-r(i, 8) * 2}s` } as CSSProperties}
        >
          <svg viewBox="0 0 60 90" aria-hidden>
            {i % 3 === 1 && <path className="wp-person__arm" d="M44 52 L54 26" stroke="#141418" strokeWidth="9" strokeLinecap="round" />}
            {i % 3 === 1 && <path className="wp-person__arm" d="M44 52 L54 26" stroke={c} strokeWidth="5" strokeLinecap="round" />}
            <path d="M6 90 C6 62 16 50 30 50 C44 50 54 62 54 90 Z" fill={c} stroke="#141418" strokeWidth="3" />
            <circle cx="30" cy="32" r="15" fill="#ffe0c2" stroke="#141418" strokeWidth="3" />
            <circle cx="25" cy="31" r="2" fill="#141418" />
            <circle cx="35" cy="31" r="2" fill="#141418" />
            <path d="M25 38 Q30 42 35 38" fill="none" stroke="#141418" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
      ))}
    </div>
  );
}

/** Paper background: the site's dot grid, drifting squares, a sticker, and a slide's special effect. */
export default function Backdrop({ kind, sticker, salt = 1 }: { kind: DecoKind; sticker?: string; salt?: number }) {
  return (
    <div className={`wp wp--${kind}`} aria-hidden>
      <span className="wp-dots" />
      {kind === "burst" && <span className="wp-burst" />}
      {kind !== "fire" && <Squares salt={salt} />}
      {kind === "fire" && <FireWall />}
      {kind === "crowd" && <Crowd />}
      {kind === "confetti" &&
        Array.from({ length: 30 }, (_, i) => (
          <i
            key={i}
            className="wp-confetti"
            style={{
              left: `${r(i, 1) * 100}%`,
              background: CONFETTI[i % CONFETTI.length],
              "--d": `${3.5 + r(i, 3) * 4}s`,
              "--delay": `${-r(i, 4) * 7}s`,
              "--rot": `${r(i, 5) * 720}deg`,
              "--w": `${7 + r(i, 2) * 6}px`,
              "--y": `${r(i, 6) * 92}%`,
            } as CSSProperties}
          />
        ))}
      {sticker && (
        <span className="wp-sticker" style={{ "--tilt": `${(r(salt, 9) - 0.5) * 14}deg` } as CSSProperties}>
          {sticker}
        </span>
      )}
    </div>
  );
}

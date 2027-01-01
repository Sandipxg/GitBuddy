import type { CSSProperties } from "react";

/**
 * Illustrated backgrounds for GitHub Wrap slides, drawn with SVG and CSS so
 * they stay sharp, weigh nothing and animate cheaply.
 */

/** Deterministic 0..1 values, so a scene always looks the same. */
const WINDOW = ["#20265c", "#7a5a22", "#c48a28", "#ffc94a", "#fff3b8"];

const r = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Stars({ n = 40 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          className="wd-star"
          style={{ left: `${r(i, 11) * 100}%`, top: `${r(i, 12) * 100}%`, "--d": `${1.6 + r(i, 13) * 2.6}s`, "--delay": `${-r(i, 14) * 4}s`, "--s": `${1.5 + r(i, 15) * 3}px` } as CSSProperties}
        />
      ))}
    </>
  );
}

/** Deep space: nebula, a ringed planet and shooting stars. */
export function SpaceScene() {
  return (
    <div className="sc sc--space">
      <span className="sc-nebula sc-nebula--a" />
      <span className="sc-nebula sc-nebula--b" />
      <Stars n={60} />
      <span className="sc-shoot" />
      <span className="sc-shoot sc-shoot--2" />
      <span className="sc-planet">
        <i className="sc-planet__ring" />
      </span>
    </div>
  );
}

/** Comic pop art: halftone dots and a spinning starburst. */
export function PopScene() {
  return (
    <div className="sc sc--pop">
      <span className="sc-halftone" />
      <span className="sc-burst" />
      <span className="sc-burst sc-burst--inner" />
    </div>
  );
}

/** A night skyline; each lit window is one day of the year, brighter for busier days. */
export function CityScene({ levels = [] }: { levels?: number[] }) {
  const buildings = [
    [0, 38, 5],
    [9, 52, 4],
    [16, 30, 5],
    [25, 64, 4],
    [32, 44, 5],
    [41, 72, 5],
    [50, 36, 4],
    [57, 58, 5],
    [66, 46, 4],
    [73, 68, 5],
    [82, 40, 4],
    [89, 56, 5],
  ];
  let day = 0;
  return (
    <div className="sc sc--city">
      <Stars n={30} />
      <span className="sc-moon" />
      <svg className="sc-skyline" viewBox="0 0 100 80" preserveAspectRatio="none">
        {buildings.map(([x, h, cols], b) => {
          const w = 100 / buildings.length + 1.5;
          const rows = Math.floor((h - 6) / 4.2);
          const windows = [];
          for (let row = 0; row < rows; row++) {
            for (let c = 0; c < cols; c++) {
              const lvl = levels.length ? levels[day % levels.length] : Math.floor(r(day, b) * 5);
              day++;
              windows.push(
                <rect
                  key={`${row}-${c}`}
                  className={`sc-win sc-win--${lvl}`}
                  x={x + 1.2 + c * ((w - 2.4) / cols)}
                  y={80 - h + 4 + row * 4.2}
                  width={(w - 2.4) / cols - 0.7}
                  height={2.4}
                  fill={WINDOW[lvl]}
                  style={{ animationDelay: `${-r(day, 3) * 6}s` }}
                />,
              );
            }
          }
          return (
            <g key={b}>
              <rect className="sc-bldg" x={x} y={80 - h} width={w} height={h} fill={b % 2 ? "#12163d" : "#0c0f2e"} />
              {windows}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Retro synthwave: striped sun, mountains and a neon grid floor that moves. */
export function SynthScene() {
  return (
    <div className="sc sc--synth">
      <Stars n={24} />
      <span className="sc-sun" />
      <svg className="sc-mountains" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
        <path fill="#1d0b3d" stroke="#ff4fd8" strokeWidth="0.4" d="M0 30 L0 18 L12 8 L22 16 L34 4 L46 17 L58 9 L70 18 L82 6 L92 14 L100 10 L100 30 Z" />
      </svg>
      <span className="sc-grid" />
    </div>
  );
}

const GLYPHS = "01{}<>/=;()[]+-*#$&gitpushcommitmergeconstletfn=>";

/** Falling code, like a terminal raining commits. */
export function CodeScene() {
  return (
    <div className="sc sc--code">
      {Array.from({ length: 18 }, (_, c) => {
        const text = Array.from({ length: 28 }, (_, k) => GLYPHS[Math.floor(r(c * 31 + k, 5) * GLYPHS.length)]).join("\n");
        return (
          <pre
            key={c}
            className="sc-rain"
            style={{ left: `${c * 5.6}%`, "--d": `${6 + r(c, 6) * 8}s`, "--delay": `${-r(c, 7) * 10}s`, "--o": 0.18 + r(c, 8) * 0.35 } as CSSProperties}
          >
            {text}
          </pre>
        );
      })}
    </div>
  );
}

/** Planets orbiting through a nebula. */
export function PlanetsScene() {
  return (
    <div className="sc sc--planets">
      <span className="sc-nebula sc-nebula--a" />
      <span className="sc-nebula sc-nebula--c" />
      <Stars n={50} />
      {[0, 1, 2].map((i) => (
        <span key={i} className={`sc-orbit sc-orbit--${i}`}>
          <i />
        </span>
      ))}
    </div>
  );
}

const NODES: [number, number][] = [
  [8, 14], [30, 8], [55, 16], [82, 10], [18, 36], [44, 30], [70, 34], [92, 40],
  [10, 62], [36, 56], [62, 60], [86, 68], [24, 86], [50, 80], [76, 90],
];

/** A glowing network with data flowing along the links. */
export function NetworkScene() {
  const links: [number, number][] = [];
  NODES.forEach(([x, y], i) =>
    NODES.forEach(([x2, y2], j) => {
      if (j > i && Math.hypot(x - x2, y - y2) < 30) links.push([i, j]);
    }),
  );
  return (
    <div className="sc sc--network">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {links.map(([a, b], k) => (
          <line
            key={k}
            className="sc-link"
            stroke="rgba(140,220,255,0.45)"
            strokeWidth="0.35"
            x1={NODES[a][0]}
            y1={NODES[a][1]}
            x2={NODES[b][0]}
            y2={NODES[b][1]}
            style={{ animationDelay: `${-r(k, 9) * 3}s` }}
          />
        ))}
      </svg>
      {NODES.map(([x, y], i) => (
        <i key={i} className="sc-node" style={{ left: `${x}%`, top: `${y}%`, "--delay": `${-r(i, 10) * 2.4}s` } as CSSProperties} />
      ))}
    </div>
  );
}

/** A stage: swinging spotlights and a glowing floor. */
export function StageScene() {
  return (
    <div className="sc sc--stage">
      <span className="sc-spot sc-spot--l" />
      <span className="sc-spot sc-spot--c" />
      <span className="sc-spot sc-spot--r" />
      <span className="sc-floor" />
    </div>
  );
}

/** Northern lights over a starry sky. */
export function AuroraScene() {
  return (
    <div className="sc sc--aurora">
      <Stars n={40} />
      <span className="sc-aurora sc-aurora--a" />
      <span className="sc-aurora sc-aurora--b" />
      <span className="sc-aurora sc-aurora--c" />
    </div>
  );
}

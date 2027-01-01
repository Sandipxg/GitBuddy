import type { CSSProperties, ReactNode } from "react";
import { FireWall } from "./Fire";
import { AuroraScene, CityScene, CodeScene, NetworkScene, PlanetsScene, PopScene, SpaceScene, StageScene, SynthScene } from "./Scenes";

export type DecoKind =
  | "squares" | "rays" | "embers" | "confetti" | "orbits" | "stars" | "fire"
  | "space" | "pop" | "city" | "synth" | "code" | "planets" | "network" | "stage" | "aurora";

/** Deterministic 0..1 values, so the same slide always looks the same. */
const r = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const CONFETTI = ["#ffd166", "#ff5b1f", "#4cc9f0", "#8ac926", "#f72585", "#ffffff"];

function pieces(kind: DecoKind, levels?: number[]): ReactNode {
  switch (kind) {
    case "space":
      return <SpaceScene />;
    case "pop":
      return (
        <>
          <PopScene />
          <span className="wd-rays" />
          <span className="wd-shock" />
          <span className="wd-shock wd-shock--2" />
        </>
      );
    case "city":
      return <CityScene levels={levels} />;
    case "synth":
      return <SynthScene />;
    case "code":
      return <CodeScene />;
    case "planets":
      return <PlanetsScene />;
    case "network":
      return <NetworkScene />;
    case "stage":
      return (
        <>
          <StageScene />
          {pieces("confetti")}
        </>
      );
    case "aurora":
      return (
        <>
          <AuroraScene />
          {pieces("confetti")}
        </>
      );
    case "squares":
      return Array.from({ length: 16 }, (_, i) => (
        <i
          key={i}
          className="wd-square"
          style={{ left: `${r(i, 1) * 96}%`, "--s": `${8 + r(i, 2) * 16}px`, "--d": `${7 + r(i, 3) * 7}s`, "--delay": `${-r(i, 4) * 12}s`, "--o": 0.15 + r(i, 5) * 0.45 } as CSSProperties}
        />
      ));
    case "fire":
      return (
        <>
          <FireWall />
          {Array.from({ length: 40 }, (_, i) => (
            <i
              key={i}
              className="wd-ember wd-ember--hot"
              style={{ left: `${r(i, 1) * 100}%`, "--s": `${3 + r(i, 2) * 7}px`, "--d": `${2 + r(i, 3) * 3}s`, "--delay": `${-r(i, 4) * 5}s`, "--dx": `${(r(i, 5) - 0.5) * 120}px` } as CSSProperties}
            />
          ))}
        </>
      );
    case "embers":
      return Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          className="wd-ember"
          style={{ left: `${10 + r(i, 1) * 80}%`, "--s": `${3 + r(i, 2) * 6}px`, "--d": `${3 + r(i, 3) * 4}s`, "--delay": `${-r(i, 4) * 6}s`, "--dx": `${(r(i, 5) - 0.5) * 80}px` } as CSSProperties}
        />
      ));
    case "confetti":
      return Array.from({ length: 34 }, (_, i) => (
        <i
          key={i}
          className="wd-confetti"
          style={{ left: `${r(i, 1) * 100}%`, background: CONFETTI[i % CONFETTI.length], "--d": `${3.5 + r(i, 3) * 4}s`, "--delay": `${-r(i, 4) * 7}s`, "--rot": `${r(i, 5) * 720}deg`, "--w": `${6 + r(i, 2) * 6}px` } as CSSProperties}
        />
      ));
    case "stars":
      return Array.from({ length: 28 }, (_, i) => (
        <i key={i} className="wd-star" style={{ left: `${r(i, 1) * 100}%`, top: `${r(i, 2) * 100}%`, "--d": `${1.6 + r(i, 3) * 2.6}s`, "--delay": `${-r(i, 4) * 4}s`, "--s": `${2 + r(i, 5) * 4}px` } as CSSProperties} />
      ));
    case "orbits":
      return [0, 1, 2, 3].map((i) => (
        <span key={i} className="wd-orbit" style={{ "--size": `${14 + i * 9}rem`, "--d": `${10 + i * 6}s`, "--dir": i % 2 ? "reverse" : "normal" } as CSSProperties}>
          <i />
        </span>
      ));
    case "rays":
      return (
        <>
          <span className="wd-rays" />
          <span className="wd-rays wd-rays--back" />
          <span className="wd-shock" />
          <span className="wd-shock wd-shock--2" />
        </>
      );
  }
}

/** Moving background for a slide: drifting colour blobs, a slow dot grid, and one kind of decoration. */
export default function Backdrop({ kind, levels }: { kind: DecoKind; levels?: number[] }) {
  return (
    <div className={`wd wd--${kind}`} aria-hidden>
      <span className="wd-blob wd-blob--a" />
      <span className="wd-blob wd-blob--b" />
      <span className="wd-blob wd-blob--c" />
      <span className="wd-dots" />
      {pieces(kind, levels)}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";

/**
 * A curved ribbon whose words keep moving forward along the curve (D-020).
 * The phrase is repeated enough times to cover the path plus one copy, and
 * the text slides by exactly one copy before wrapping, so the loop is seamless.
 * Static for people who prefer reduced motion; paused while off screen.
 */
export default function MovingRibbon({
  id,
  d,
  viewBox,
  className,
  preserveAspectRatio,
  phrase,
  speed = 60,
}: {
  id: string;
  /** SVG path the text follows. */
  d: string;
  viewBox: string;
  className: string;
  preserveAspectRatio: string;
  /** One copy of the text, e.g. "LIVE LEADERBOARD ✦ SWOC SEASON 7 ✦ ". */
  phrase: string;
  /** User units per second. */
  speed?: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const measureRef = useRef<SVGTextElement>(null);
  const textPathRef = useRef<SVGTextPathElement>(null);
  const [copies, setCopies] = useState(3);

  useEffect(() => {
    const svg = svgRef.current;
    const path = pathRef.current;
    const measure = measureRef.current;
    const textPath = textPathRef.current;
    if (!svg || !path || !measure || !textPath) return;

    let seg = 0;
    const size = () => {
      seg = measure.getComputedTextLength();
      if (seg > 0) setCopies(Math.ceil(path.getTotalLength() / seg) + 2);
    };
    size();
    // Web fonts change the text width once they load.
    void document.fonts?.ready.then(size);

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = true;
    let offset = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (seg > 0) {
        offset = (offset + speed * dt) % seg;
        // Forward along the path: start one copy back and slide towards 0.
        textPath.setAttribute("startOffset", String(offset - seg));
      }
      if (visible && !reduce?.matches) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && visible && !reduce?.matches) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) start();
            else stop();
          })
        : null;
    io?.observe(svg);
    const onMotion = () => (reduce?.matches ? stop() : start());
    reduce?.addEventListener?.("change", onMotion);
    start();
    return () => {
      stop();
      io?.disconnect();
      reduce?.removeEventListener?.("change", onMotion);
    };
  }, [phrase, speed]);

  return (
    <svg ref={svgRef} className={className} aria-hidden="true" viewBox={viewBox} preserveAspectRatio={preserveAspectRatio}>
      <defs>
        <path ref={pathRef} id={id} d={d} />
      </defs>
      <use href={`#${id}`} className="lp-ribbon__band" />
      {/* Invisible copy, only to measure one phrase. */}
      <text ref={measureRef} className="lp-ribbon__text" visibility="hidden" xmlSpace="preserve" style={{ whiteSpace: "pre" }}>
        {phrase}
      </text>
      <text className="lp-ribbon__text" dominantBaseline="central" xmlSpace="preserve" style={{ whiteSpace: "pre" }}>
        <textPath ref={textPathRef} href={`#${id}`} startOffset="0">
          {phrase.repeat(copies)}
        </textPath>
      </text>
    </svg>
  );
}

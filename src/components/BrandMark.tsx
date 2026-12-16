/** Logo mark: a 3×3 grid of contribution squares. */
const CELLS = [0.35, 0.6, 1, 0.6, 1, 0.45, 1, 0.45, 0.8];

export default function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} aria-hidden>
      <svg viewBox="0 0 24 24" style={{ width: "62%", height: "62%" }}>
        {CELLS.map((o, i) => (
          <rect key={i} x={(i % 3) * 8 + 0.5} y={Math.floor(i / 3) * 8 + 0.5} width="7" height="7" rx="1.8" fill="currentColor" opacity={o} />
        ))}
      </svg>
    </span>
  );
}

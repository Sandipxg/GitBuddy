import CountUp from "./reactbits/CountUp/CountUp";

const NUMBER = /^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(.*)$/s;

/**
 * Counts a formatted value up from zero ("333,968", "6.46 GB", "4 repos").
 * Anything that doesn't start with a number is shown as it is.
 */
export default function AnimatedValue({ value, duration = 1.2 }: { value: string | number; duration?: number }) {
  const text = String(value);
  const m = NUMBER.exec(text);
  if (!m) return <>{text}</>;
  const [, int, frac = "", rest] = m;
  const to = Number(int.replaceAll(",", "") + frac);
  if (!Number.isFinite(to)) return <>{text}</>;
  return (
    <>
      <CountUp
        to={to}
        duration={duration}
        trigger="load"
        separator={int.includes(",") ? "," : ""}
        decimals={frac ? frac.length - 1 : 0}
      />
      {rest}
    </>
  );
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat("en");

export function formatNumber(value: number | null | undefined): string {
  return plain.format(Number(value) || 0);
}

/** 1234 → "1.2K"; values below 10 000 are shown in full. */
export function formatCompact(value: number | null | undefined): string {
  const n = Number(value) || 0;
  return Math.abs(n) < 10_000 ? plain.format(n) : compact.format(n);
}

/** Size reported by GitHub in kilobytes → human readable. */
export function formatSizeKb(kb: number): string {
  if (kb >= 1024 * 1024) return `${(kb / (1024 * 1024)).toFixed(2)} GB`;
  if (kb >= 1024) return `${(kb / 1024).toFixed(2)} MB`;
  return `${plain.format(kb)} KB`;
}

export function formatDate(
  iso: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" },
): string {
  if (iso === null || iso === undefined || iso === "") return "Unknown";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Unknown" : d.toLocaleDateString(undefined, options);
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3 days ago", "in 5 minutes", "now". */
export function formatRelative(target: string | number | Date, now: number = Date.now()): string {
  const t = new Date(target).getTime();
  if (Number.isNaN(t)) return "Unknown";
  const diffSec = Math.round((t - now) / 1000);
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diffSec) >= secs) return rtf.format(Math.round(diffSec / secs), unit);
  }
  return "just now";
}

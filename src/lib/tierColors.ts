import type { TierId } from "./analytics";

export const TIER_COLORS: Record<TierId, string> = {
  legend: "var(--red)",
  elite: "var(--accent-green)",
  rising: "var(--blue)",
  active: "var(--amber)",
  enthusiast: "var(--text-muted)",
};

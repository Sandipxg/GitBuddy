import type { CSSProperties } from "react";

export const chartTooltipStyle: CSSProperties = {
  background: "var(--bg-secondary)",
  border: "1px solid var(--border-color)",
  borderRadius: "12px",
  color: "var(--text-primary)",
  boxShadow: "var(--shadow-md)",
};

/** Brand series colours for charts: violet, cyan, pink, amber, emerald, orange, blue, then grey. */
export const SERIES_COLORS = ["#8b5cf6", "#22d3ee", "#f472b6", "#fbbf24", "#34d399", "#fb923c", "#60a5fa", "#94a3b8"];

export function seriesColor(index: number): string {
  return SERIES_COLORS[Math.min(index, SERIES_COLORS.length - 1)];
}

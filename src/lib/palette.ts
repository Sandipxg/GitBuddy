import { Clock, Search, type LucideIcon } from "lucide-react";
import type { RecentComparison, RecentProfile, RecentRepo } from "../stores/recents";
import { routeForQuery } from "./search";
import type { Route } from "./router";

export interface PaletteItem {
  kind: "tool" | "recent" | "goto";
  label: string;
  sublabel?: string;
  icon: LucideIcon;
  to: Route;
}

export interface PaletteNavItem {
  label: string;
  icon: LucideIcon;
  to: Route;
}

export interface PaletteNavGroup {
  title: string;
  items: readonly PaletteNavItem[];
}

export interface PaletteRecents {
  profiles: readonly RecentProfile[];
  comparisons: readonly RecentComparison[];
  repos: readonly RecentRepo[];
}

export function buildPaletteItems(
  query: string,
  recents: PaletteRecents,
  nav: readonly PaletteNavGroup[],
): PaletteItem[] {
  const normalizedQuery = query.trim().toLowerCase();

  const toolItems: PaletteItem[] = nav.flatMap((group) =>
    group.items
      .filter((item) => !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery))
      .map((item): PaletteItem => ({
        kind: "tool",
        label: item.label,
        sublabel: group.title !== item.label ? group.title : undefined,
        icon: item.icon,
        to: item.to,
      })),
  );

  const recentItems: PaletteItem[] = [
    ...recents.profiles
      .filter(
        (profile) =>
          !normalizedQuery ||
          profile.login.toLowerCase().includes(normalizedQuery) ||
          (profile.name ?? "").toLowerCase().includes(normalizedQuery),
      )
      .map(
        (profile): PaletteItem => ({
          kind: "recent",
          label: profile.login,
          sublabel: "Profile",
          icon: Clock,
          to: { name: "analyze", username: profile.login },
        }),
      ),
    ...recents.comparisons
      .filter(
        (comparison) =>
          !normalizedQuery ||
          comparison.first.toLowerCase().includes(normalizedQuery) ||
          comparison.second.toLowerCase().includes(normalizedQuery),
      )
      .map(
        (comparison): PaletteItem => ({
          kind: "recent",
          label: `${comparison.first} vs ${comparison.second}`,
          sublabel: "Comparison",
          icon: Clock,
          to: { name: "compare", first: comparison.first, second: comparison.second },
        }),
      ),
    ...recents.repos
      .filter((repo) => !normalizedQuery || repo.fullName.toLowerCase().includes(normalizedQuery))
      .map((repo): PaletteItem => {
        const [owner, name] = repo.fullName.split("/");
        return {
          kind: "recent",
          label: repo.fullName,
          sublabel: "Repo",
          icon: Clock,
          to: { name: "repo", owner, repo: name },
        };
      }),
  ];

  const trimmedQuery = query.trim();
  const gotoRoute = trimmedQuery ? routeForQuery(trimmedQuery) : null;
  const gotoItem: PaletteItem | null = gotoRoute
    ? {
        kind: "goto",
        label: `Go to ${trimmedQuery}`,
        sublabel: gotoRoute.name === "repo" ? "Repo Buddy" : "Analyze profile",
        icon: Search,
        to: gotoRoute,
      }
    : null;

  return [...(gotoItem ? [gotoItem] : []), ...toolItems, ...recentItems];
}

import { useSyncExternalStore } from "react";
import { parseLeague, type League } from "../server/scoring";
import { normalizeUsername, parseRepoRef } from "./github";

export type AnalyzeTab = "overview" | "repos" | "activity";

export function parseAnalyzeTab(value: string | null | undefined): AnalyzeTab | undefined {
  const v = value?.toLowerCase();
  return v === "overview" || v === "repos" || v === "activity" ? v : undefined;
}

export type Route =
  /** Public marketing page at `/`. */
  | { name: "landing" }
  /** Sign-in page at `/signin` (public; reads ?next= and ?error=). */
  | { name: "signin" }
  /** Public live leaderboard at `/leaderboard` (no sign-in); `?league=comet` shows one league. */
  | { name: "leaderboard"; league?: League }
  /** Public docs at `/docs`: how ranking, leagues, titles and badges work. */
  | { name: "docs" }
  /** App home at `/app`. */
  | { name: "home" }
  | { name: "watchlist" }
  /** Your own rank card, badges and progress (signed in). */
  | { name: "me" }
  /** A shared rank card: `/card/:login` (signed in). */
  | { name: "card"; username: string }
  | { name: "analyze"; username: string | null; tab?: AnalyzeTab }
  | { name: "compare"; first: string | null; second: string | null }
  | { name: "repo"; owner: string | null; repo: string | null }
  | { name: "programs"; id: string | null; org: string | null }
  /** Repos as "owner/name". */
  | { name: "repoCompare"; first: string | null; second: string | null }
  | { name: "contributions"; username: string | null }
  | { name: "not_found" };

/** Parses a pathname (plus legacy query params) into a route. */
export function parseRoute(pathname: string, search = ""): Route {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(search);

  if (parts.length === 0) {
    // Support `/?user=x` and `/?compare=a,b` style links.
    const u = normalizeUsername(params.get("user"));
    if (u) return { name: "analyze", username: u };
    const c = params.get("compare")?.split(",") ?? [];
    if (c.length === 2) return { name: "compare", first: normalizeUsername(c[0]), second: normalizeUsername(c[1]) };
    return { name: "landing" };
  }

  const [head, a, b, ...rest] = parts;
  if (head === "repo-compare") {
    if (parts.length > 5) return { name: "not_found" };
    const ref = (o?: string, r?: string) => (o && r ? parseRepoRef(`${o}/${r}`) : null);
    const one = ref(a, b);
    const two = ref(rest[0], rest[1]);
    return {
      name: "repoCompare",
      first: one ? `${one.owner}/${one.repo}` : null,
      second: two ? `${two.owner}/${two.repo}` : null,
    };
  }
  if (rest.length > 0) return { name: "not_found" };
  if (head === "watchlist" && !a) return { name: "watchlist" };
  if (head === "app" && !a) return { name: "home" };
  if (head === "me" && !a) return { name: "me" };
  if (head === "card" && a && !b) {
    const u = normalizeUsername(a);
    return u ? { name: "card", username: u } : { name: "not_found" };
  }
  if (head === "signin" && !a) return { name: "signin" };
  if (head === "docs" && !a) return { name: "docs" };
  if (head === "leaderboard" && !a) {
    const league = parseLeague(params.get("league"));
    return league ? { name: "leaderboard", league } : { name: "leaderboard" };
  }
  if (head === "analyze" && !b) {
    const tab = parseAnalyzeTab(params.get("tab"));
    return tab
      ? { name: "analyze", username: normalizeUsername(a), tab }
      : { name: "analyze", username: normalizeUsername(a) };
  }
  if (head === "contributions" && !b) return { name: "contributions", username: normalizeUsername(a) };
  if (head === "compare") return { name: "compare", first: normalizeUsername(a), second: normalizeUsername(b) };
  if (head === "programs") {
    if (a === "org") return b ? { name: "programs", id: null, org: normalizeUsername(b) } : { name: "not_found" };
    if (b) return { name: "not_found" };
    return { name: "programs", id: a && /^[a-z0-9-]{1,40}$/.test(a) ? a : null, org: null };
  }
  if (head === "repo") {
    const ref = a && b ? parseRepoRef(`${a}/${b}`) : null;
    return { name: "repo", owner: ref?.owner ?? null, repo: ref?.repo ?? null };
  }
  return { name: "not_found" };
}

export function buildPath(route: Route): string {
  switch (route.name) {
    case "landing":
    case "not_found":
      return "/";
    case "watchlist":
      return "/watchlist";
    case "home":
      return "/app";
    case "signin":
      return "/signin";
    case "docs":
      return "/docs";
    case "me":
      return "/me";
    case "card":
      return `/card/${encodeURIComponent(route.username)}`;
    case "leaderboard":
      return route.league ? `/leaderboard?league=${route.league}` : "/leaderboard";
    case "analyze": {
      if (!route.username) return "/analyze";
      const base = `/analyze/${encodeURIComponent(route.username)}`;
      return route.tab && route.tab !== "overview" ? `${base}?tab=${route.tab}` : base;
    }
    case "compare":
      return route.first && route.second
        ? `/compare/${encodeURIComponent(route.first)}/${encodeURIComponent(route.second)}`
        : "/compare";
    case "repoCompare": {
      const seg = (full: string | null) => (full ? full.split("/").map(encodeURIComponent).join("/") : null);
      const parts = [seg(route.first), seg(route.second)].filter(Boolean);
      // A lone second repo can't be expressed in the path, so it is dropped.
      return route.first ? `/repo-compare/${parts.join("/")}` : "/repo-compare";
    }
    case "contributions":
      return route.username ? `/contributions/${encodeURIComponent(route.username)}` : "/contributions";
    case "programs":
      if (route.org) return `/programs/org/${encodeURIComponent(route.org)}`;
      return route.id ? `/programs/${encodeURIComponent(route.id)}` : "/programs";
    case "repo":
      return route.owner && route.repo
        ? `/repo/${encodeURIComponent(route.owner)}/${encodeURIComponent(route.repo)}`
        : "/repo";
  }
}

/* ----------------------------------------------------------------------------
 * Tiny History-API router (no dependency needed for a handful of routes).
 * ------------------------------------------------------------------------- */

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

const getLocationKey = () => window.location.pathname + window.location.search;

export function navigate(to: Route | string, { replace = false, scroll = true } = {}) {
  const path = typeof to === "string" ? to : buildPath(to);
  if (path === getLocationKey()) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", path);
  if (scroll) window.scrollTo({ top: 0 });
  notify();
}

export function useRoute(): Route {
  const key = useSyncExternalStore(subscribe, getLocationKey, () => "/");
  const [pathname, search = ""] = key.split("?");
  return parseRoute(pathname, search ? `?${search}` : "");
}

/**
 * A post-sign-in destination that can only point inside this app: a path that
 * starts with a single "/" and isn't the sign-in page itself. Anything else
 * (absolute URLs, protocol-relative "//host", backslashes) falls back to /app.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/app";
  if (next === "/" || next.startsWith("/signin")) return "/app";
  return next;
}

/** Absolute URL for a route, for share links. */
export function absoluteUrl(route: Route): string {
  return `${window.location.origin}${buildPath(route)}`;
}

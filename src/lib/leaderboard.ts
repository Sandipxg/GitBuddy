import type { CheckResult, RankedEntry } from "../server/leaderboard";
import type { League } from "../server/scoring";
import { authClient } from "./authClient";
import { buildPath } from "./router";

export { LEAGUES, LEAGUE_MIN, LEAGUE_COLORS, LEAGUE_LABELS, PULSE_PARTS, BADGE_RULES } from "../server/scoring";
export type { Badge, BadgeId, League } from "../server/scoring";
export type { CheckResult, RankedEntry };

export const SITE_URL = "https://gitbuddy-project.vercel.app";

/** Public links for sharing a rank, without account/session or tracking data. */
export function rankShareLinks(login: string) {
  const url = `${SITE_URL}${buildPath({ name: "leaderboard", user: login })}`;
  const title = "My rank on GitBuddy";
  return {
    url,
    title,
    x: `https://twitter.com/intent/tweet?${new URLSearchParams({ text: title, url })}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}`,
  };
}

/** Markdown for a GitHub profile README: the rank card, linking to the board. */
export function readmeSnippet(login: string, theme: "dark" | "light" = "dark"): string {
  const q = `user=${encodeURIComponent(login)}${theme === "light" ? "&theme=light" : ""}`;
  return `[![GitBuddy rank](${SITE_URL}/api/card?${q})](${SITE_URL}/leaderboard)`;
}

export interface Board {
  top: RankedEntry[];
  total: number;
  /** The requested user's entry, when `user` was passed (null: not ranked). */
  me?: RankedEntry | null;
}

export class LeaderboardApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "LeaderboardApiError";
  }
}

async function parse<T>(res: Response): Promise<T> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) {
    const b = (body ?? {}) as { error?: string; message?: string };
    throw new LeaderboardApiError(res.status, b.error ?? "unknown", b.message ?? `The leaderboard returned an error (${res.status}).`);
  }
  return body as T;
}

export async function fetchBoard(limit = 50, user?: string | null, signal?: AbortSignal, league?: League | null): Promise<Board> {
  const q = `limit=${limit}${user ? `&user=${encodeURIComponent(user)}` : ""}${league ? `&league=${league}` : ""}`;
  return parse<Board>(await fetch(`/api/leaderboard?${q}`, { signal }));
}

/**
 * Ranks the signed-in account. The server reads the user's activity from
 * GitHub with their own access token, sent as a Bearer header and never
 * stored, and checks the token belongs to `username`. With `dev`, the local
 * dev server ranks any username with its own token.
 */
export async function checkMyRank(username: string, dev = false): Promise<CheckResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!dev) {
    const { data, error } = await authClient.getAccessToken({ useAccountCookie: true });
    if (error || !data?.accessToken) {
      throw new LeaderboardApiError(401, "sign_in_required", "Your GitHub sign-in has expired. Sign in again to check your rank.");
    }
    headers.Authorization = `Bearer ${data.accessToken}`;
  }
  return parse<CheckResult>(
    await fetch("/api/leaderboard", {
      method: "POST",
      credentials: "same-origin",
      headers,
      body: JSON.stringify({ username }),
    }),
  );
}

/** Set before the GitHub sign-in redirect, so the check runs on return. */
export const CHECK_AFTER_SIGN_IN = "gb-leaderboard-check";

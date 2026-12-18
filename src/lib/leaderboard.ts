import type { CheckResult, RankedEntry } from "../server/leaderboard";
import type { Tier } from "../server/scoring";
import { authClient } from "./authClient";

export type { CheckResult, RankedEntry, Tier };

export const TIER_LABELS: Record<Tier, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  platinum: "Platinum",
  diamond: "Diamond",
  legend: "Legend",
};

export const TIER_COLORS: Record<Tier, string> = {
  bronze: "#c27c4a",
  silver: "#9aa4b2",
  gold: "#d4a72c",
  platinum: "#3fb9c4",
  diamond: "#58a6ff",
  legend: "#da3633",
};

export interface Board {
  top: RankedEntry[];
  total: number;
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

export async function fetchBoard(limit = 50, signal?: AbortSignal): Promise<Board> {
  return parse<Board>(await fetch(`/api/leaderboard?limit=${limit}`, { signal }));
}

/**
 * Ranks the signed-in account. The server reads the user's activity from
 * GitHub with their own access token, sent as a Bearer header and never
 * stored. `devUsername` is only honoured by the local dev server.
 */
export async function checkMyRank(devUsername?: string): Promise<CheckResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!devUsername) {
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
      body: JSON.stringify(devUsername ? { username: devUsername } : {}),
    }),
  );
}

/** Set before the GitHub sign-in redirect, so the check runs on return. */
export const CHECK_AFTER_SIGN_IN = "gb-leaderboard-check";

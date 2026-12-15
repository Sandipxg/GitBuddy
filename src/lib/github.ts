import type { GitHubProfile, GitHubRepo, GitHubUser, RateLimitInfo } from "./types";

export const GITHUB_API = "https://api.github.com";
const PER_PAGE = 100;
/** Hard cap on repository pages per profile (5 × 100 = 500 repos). */
export const MAX_REPO_PAGES = 5;

export type GitHubErrorKind = "not_found" | "rate_limited" | "unauthorized" | "network" | "invalid" | "unknown";

export class GitHubApiError extends Error {
  readonly kind: GitHubErrorKind;
  readonly status: number;
  readonly rateLimit: RateLimitInfo | null;

  constructor(kind: GitHubErrorKind, message: string, status = 0, rateLimit: RateLimitInfo | null = null) {
    super(message);
    this.name = "GitHubApiError";
    this.kind = kind;
    this.status = status;
    this.rateLimit = rateLimit;
  }
}

export interface RequestOptions {
  /** Optional personal access token (raises the limit from 60 to 5 000 requests/hour). */
  token?: string | null;
  signal?: AbortSignal;
  /** Called with the latest rate-limit headers after every response. */
  onRateLimit?: (info: RateLimitInfo) => void;
  fetchImpl?: typeof fetch;
}

/* ----------------------------------------------------------------------------
 * Username helpers
 * ------------------------------------------------------------------------- */

const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

/**
 * Accepts "octocat", "@octocat", "github.com/octocat" or a full profile URL and
 * returns the bare username, or null when the input can't be a GitHub login.
 */
export function normalizeUsername(input: string | null | undefined): string | null {
  if (!input) return null;
  let value = input.trim();
  const urlMatch = value.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)/i);
  if (urlMatch) value = urlMatch[1];
  value = value.replace(/^@/, "").replace(/\/+$/, "");
  return USERNAME_RE.test(value) ? value : null;
}

/* ----------------------------------------------------------------------------
 * Low-level request
 * ------------------------------------------------------------------------- */

export function parseRateLimit(headers: Headers): RateLimitInfo | null {
  const limit = headers.get("x-ratelimit-limit");
  const remaining = headers.get("x-ratelimit-remaining");
  const reset = headers.get("x-ratelimit-reset");
  if (limit === null || remaining === null || reset === null) return null;
  return { limit: Number(limit), remaining: Number(remaining), resetAt: Number(reset) * 1000 };
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const doFetch = opts.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await doFetch(`${GITHUB_API}${path}`, { headers, signal: opts.signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new GitHubApiError("network", "Could not reach GitHub. Check your connection and try again.");
  }

  const rateLimit = parseRateLimit(res.headers);
  if (rateLimit) opts.onRateLimit?.(rateLimit);

  if (res.ok) return (await res.json()) as T;

  if (res.status === 404) {
    throw new GitHubApiError("not_found", "That GitHub user doesn't exist.", 404, rateLimit);
  }
  if (res.status === 401) {
    throw new GitHubApiError(
      "unauthorized",
      "GitHub rejected your access token. Update or remove it in Settings.",
      401,
      rateLimit,
    );
  }
  if ((res.status === 403 || res.status === 429) && (rateLimit?.remaining === 0 || res.status === 429)) {
    throw new GitHubApiError(
      "rate_limited",
      "GitHub's API rate limit was reached.",
      res.status,
      rateLimit,
    );
  }
  let message = `GitHub returned an error (${res.status}).`;
  try {
    const body = (await res.json()) as { message?: string };
    if (body?.message) message = body.message;
  } catch {
    /* ignore non-JSON bodies */
  }
  throw new GitHubApiError("unknown", message, res.status, rateLimit);
}

/* ----------------------------------------------------------------------------
 * Public API
 * ------------------------------------------------------------------------- */

/** Keep only the fields the app uses, so cached profiles stay small. */
export function slimUser(u: GitHubUser): GitHubUser {
  return {
    login: u.login,
    id: u.id,
    name: u.name ?? null,
    avatar_url: u.avatar_url,
    html_url: u.html_url,
    bio: u.bio ?? null,
    company: u.company ?? null,
    blog: u.blog ?? null,
    location: u.location ?? null,
    email: u.email ?? null,
    twitter_username: u.twitter_username ?? null,
    hireable: u.hireable ?? null,
    type: u.type,
    public_repos: u.public_repos ?? 0,
    public_gists: u.public_gists ?? 0,
    followers: u.followers ?? 0,
    following: u.following ?? 0,
    created_at: u.created_at,
    updated_at: u.updated_at,
  };
}

export function slimRepo(r: GitHubRepo): GitHubRepo {
  return {
    id: r.id,
    name: r.name,
    full_name: r.full_name,
    html_url: r.html_url,
    description: r.description ?? null,
    fork: !!r.fork,
    archived: !!r.archived,
    language: r.language ?? null,
    topics: r.topics ?? [],
    homepage: r.homepage ?? null,
    license: r.license ? { key: r.license.key, name: r.license.name, spdx_id: r.license.spdx_id } : null,
    stargazers_count: r.stargazers_count ?? 0,
    forks_count: r.forks_count ?? 0,
    watchers_count: r.watchers_count ?? 0,
    open_issues_count: r.open_issues_count ?? 0,
    size: r.size ?? 0,
    created_at: r.created_at,
    updated_at: r.updated_at,
    pushed_at: r.pushed_at ?? null,
  };
}

export async function fetchUser(username: string, opts?: RequestOptions): Promise<GitHubUser> {
  return slimUser(await request<GitHubUser>(`/users/${encodeURIComponent(username)}`, opts));
}

/**
 * Fetches public repositories, following pagination up to `MAX_REPO_PAGES`.
 * Pages are requested in parallel based on the profile's `public_repos` count.
 */
export async function fetchAllRepos(
  username: string,
  publicRepos: number,
  opts?: RequestOptions,
): Promise<{ repos: GitHubRepo[]; truncated: boolean }> {
  const pages = Math.min(MAX_REPO_PAGES, Math.max(1, Math.ceil(publicRepos / PER_PAGE)));
  const base = `/users/${encodeURIComponent(username)}/repos?per_page=${PER_PAGE}&sort=updated&type=owner`;
  const results = await Promise.all(
    Array.from({ length: pages }, (_, i) => request<GitHubRepo[]>(`${base}&page=${i + 1}`, opts)),
  );
  const seen = new Set<number>();
  const repos = results
    .flat()
    .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
    .map(slimRepo);
  return { repos, truncated: publicRepos > pages * PER_PAGE };
}

export async function fetchProfile(username: string, opts?: RequestOptions): Promise<GitHubProfile> {
  const login = normalizeUsername(username);
  if (!login) {
    throw new GitHubApiError("invalid", `"${username}" isn't a valid GitHub username.`);
  }
  const user = await fetchUser(login, opts);
  const { repos, truncated } = await fetchAllRepos(user.login, user.public_repos, opts);
  return { user, repos, reposTruncated: truncated };
}

/** Current rate-limit status. This endpoint does not count against the limit. */
export async function fetchRateLimit(opts?: RequestOptions): Promise<RateLimitInfo> {
  const body = await request<{ resources: { core: { limit: number; remaining: number; reset: number } } }>(
    "/rate_limit",
    opts,
  );
  const core = body.resources.core;
  return { limit: core.limit, remaining: core.remaining, resetAt: core.reset * 1000 };
}

/** Human-friendly message for any error thrown while loading a profile. */
export function describeError(err: unknown): string {
  if (err instanceof GitHubApiError) {
    if (err.kind === "rate_limited" && err.rateLimit) {
      const mins = Math.max(1, Math.ceil((err.rateLimit.resetAt - Date.now()) / 60000));
      return `GitHub's API rate limit was reached. It resets in about ${mins} minute${mins === 1 ? "" : "s"} — or add a personal access token in Settings.`;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}

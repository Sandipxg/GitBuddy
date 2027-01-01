import type {
  CollaborationData,
  CommitWeek,
  DiscoverRepo,
  ContributionPR,
  ContributionRepoMeta,
  ContributionsData,
  DiscoverIssue,
  DiscoverIssueResult,
  DiscoverResult,
  GitHubEvent,
  GitHubLicense,
  GitHubProfile,
  GitHubRepo,
  GitHubUser,
  RateLimitInfo,
  RepoCommit,
  RepoContributor,
  RepoDetails,
  RepoInsights,
  RepoIssue,
  RepoPull,
  RepoRelease,
  WorkItem,
  WorkOutcome,
  WorkSet,
} from "./types";
import { BEGINNER_LABEL_RE, HELP_LABEL_RE } from "./repoBuddy";
import { scheduledGet, type SharedResponse } from "./githubScheduler";
import { clearValidatorCache, readCached, writeCached } from "./validatorCache";

export const GITHUB_API = "https://api.github.com";
const PER_PAGE = 100;
/** Hard cap on repository pages per profile (5 × 100 = 500 repos). */
export const MAX_REPO_PAGES = 5;
export const MAX_REPOS = MAX_REPO_PAGES * PER_PAGE;
/** Number of issues requested per Search API page on Programs & organizations. */
export const ISSUE_SEARCH_PER_PAGE = 30;
/** GitHub's Search API returns at most the first 1,000 accessible results per query. */
export const SEARCH_MAX_RESULTS = 1000;

export type GitHubErrorKind = "not_found" | "rate_limited" | "unauthorized" | "network" | "invalid" | "unknown";

export class GitHubApiError extends Error {
  readonly kind: GitHubErrorKind;
  readonly status: number;
  readonly rateLimit: RateLimitInfo | null;
  /** GitHub rate-limit bucket (e.g. "core" or "search"), when known. */
  readonly resource: string | null;

  constructor(
    kind: GitHubErrorKind,
    message: string,
    status = 0,
    rateLimit: RateLimitInfo | null = null,
    resource: string | null = null,
  ) {
    super(message);
    this.name = "GitHubApiError";
    this.kind = kind;
    this.status = status;
    this.rateLimit = rateLimit;
    this.resource = resource;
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
  return {
    limit: Number(limit),
    remaining: Number(remaining),
    resetAt: Number(reset) * 1000,
  };
}

/** Parses GitHub's `Retry-After` header (delta seconds or HTTP date) into epoch ms. */
export function parseRetryAfter(headers: Headers, now = Date.now()): number | null {
  const raw = headers.get("retry-after")?.trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return now + Number(raw) * 1000;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

interface InternalOptions extends RequestOptions {
  /** Message for a 404 (defaults to the user-not-found message). */
  notFoundMessage?: string;
}

/**
 * `slim` keeps only the fields the app uses, before the response is cached: a raw page of 100
 * repositories is about ten times larger than a slimmed one.
 */
async function request<Raw, T = Raw>(path: string, opts: InternalOptions = {}, slim?: (raw: Raw) => T): Promise<T> {
  const doFetch = opts.fetchImpl ?? fetch;
  const url = `${GITHUB_API}${path}`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const cached = readCached(url, opts.token);
  if (cached) headers[cached.header] = cached.value;

  let res: SharedResponse;
  try {
    res = await scheduledGet(url, {
      headers,
      token: opts.token,
      signal: opts.signal,
      fetchImpl: doFetch,
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new GitHubApiError("network", "Could not reach GitHub. Check your connection and try again.");
  }

  // The search API has its own, much smaller bucket; only the core bucket drives the header pill.
  const report = (responseHeaders: Headers) => {
    const info = parseRateLimit(responseHeaders);
    const bucket = responseHeaders.get("x-ratelimit-resource");
    if (info && (!bucket || bucket === "core")) opts.onRateLimit?.(info);
    return info;
  };
  if (res.retriedHeaders) report(res.retriedHeaders);
  const rateLimit = report(res.headers);
  const resource = res.headers.get("x-ratelimit-resource");

  if (res.status === 304 && cached) {
    try {
      return JSON.parse(cached.body) as T;
    } catch {
      // The copy is damaged. With an empty cache the next try has no validator, so GitHub sends the body.
      clearValidatorCache();
      return request(path, opts, slim);
    }
  }
  if (res.status === 202 && path.endsWith("/stats/commit_activity")) {
    throw new GitHubApiError("unknown", "GitHub is preparing commit statistics. Try again shortly.", 202);
  }
  if (res.status === 204) return null as T;
  if (res.ok) {
    const raw = JSON.parse(res.text);
    const data: T = slim ? slim(raw) : raw;
    writeCached(url, opts.token, res, data);
    return data;
  }

  if (res.status === 404) {
    throw new GitHubApiError("not_found", opts.notFoundMessage ?? "That GitHub user doesn't exist.", 404, rateLimit);
  }
  if (res.status === 401) {
    throw new GitHubApiError(
      "unauthorized",
      "Your GitHub sign-in has expired. Sign out and sign in again.",
      401,
      rateLimit,
    );
  }
  let body: { message?: string } | null = null;
  try {
    body = JSON.parse(res.text) as { message?: string };
  } catch {
    /* ignore non-JSON bodies */
  }
  // Primary limit (remaining = 0), 429, or GitHub's "secondary rate limit" for bursts of searches.
  if (
    (res.status === 403 || res.status === 429) &&
    (rateLimit?.remaining === 0 || res.status === 429 || /rate limit/i.test(body?.message ?? ""))
  ) {
    const isSearch = resource === "search" || path.startsWith("/search/");
    const bucket = resource ?? (isSearch ? "search" : null);
    const retryAfterAt = parseRetryAfter(res.headers);
    const secondary = rateLimit !== null && rateLimit.remaining > 0 && res.status !== 429;
    if (secondary) {
      const retryInfo =
        retryAfterAt !== null ? { limit: rateLimit.limit, remaining: rateLimit.remaining, resetAt: retryAfterAt } : null;
      throw new GitHubApiError(
        "rate_limited",
        "GitHub is slowing down rapid searches. Wait a minute and try again.",
        res.status,
        retryInfo,
        bucket,
      );
    }
    const effectiveRateLimit =
      retryAfterAt !== null
        ? { limit: rateLimit?.limit ?? 0, remaining: rateLimit?.remaining ?? 0, resetAt: retryAfterAt }
        : rateLimit;
    throw new GitHubApiError(
      "rate_limited",
      isSearch ? "GitHub's search rate limit was reached." : "GitHub's API rate limit was reached.",
      res.status,
      effectiveRateLimit,
      bucket,
    );
  }
  throw new GitHubApiError("unknown", body?.message || `GitHub returned an error (${res.status}).`, res.status, rateLimit, resource);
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
  return request(`/users/${encodeURIComponent(username)}`, opts, slimUser);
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
    Array.from({ length: pages }, (_, i) =>
      request(`${base}&page=${i + 1}`, opts, (page: GitHubRepo[]) => page.map(slimRepo)),
    ),
  );
  const seen = new Set<number>();
  const repos = results.flat().filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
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

/* ----------------------------------------------------------------------------
 * Repo Buddy
 * ------------------------------------------------------------------------- */

const REPO_NAME_RE = /^[\w.-]{1,100}$/;

/**
 * Accepts "owner/repo", "github.com/owner/repo", a full repository URL (with
 * extra path segments or ".git") and returns the parts, or null.
 */
export function parseRepoRef(input: string | null | undefined): { owner: string; repo: string } | null {
  if (!input) return null;
  let value = input.trim().replace(/^git@github\.com:/i, "");
  value = value.replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "");
  value = value.split(/[?#]/)[0];
  const [owner, rawRepo] = value.split("/").filter(Boolean);
  const repo = rawRepo?.replace(/\.git$/i, "");
  if (!owner || !repo || !normalizeUsername(owner) || normalizeUsername(owner) !== owner) return null;
  if (!REPO_NAME_RE.test(repo) || repo === "." || repo === "..") return null;
  return { owner, repo };
}

const slimLicense = (l: GitHubLicense | null | undefined): GitHubLicense | null =>
  l ? { key: l.key, name: l.name, spdx_id: l.spdx_id } : null;

type RawRepo = Omit<RepoDetails, "parent_full_name"> & {
  parent?: { full_name: string };
};

export function slimRepoDetails(r: RawRepo): RepoDetails {
  return {
    id: r.id,
    name: r.name,
    full_name: r.full_name,
    html_url: r.html_url,
    description: r.description ?? null,
    homepage: r.homepage || null,
    owner: {
      login: r.owner.login,
      avatar_url: r.owner.avatar_url,
      type: r.owner.type,
    },
    fork: !!r.fork,
    archived: !!r.archived,
    disabled: !!r.disabled,
    parent_full_name: r.parent?.full_name ?? null,
    language: r.language ?? null,
    topics: r.topics ?? [],
    license: slimLicense(r.license),
    default_branch: r.default_branch,
    stargazers_count: r.stargazers_count ?? 0,
    forks_count: r.forks_count ?? 0,
    subscribers_count: r.subscribers_count ?? 0,
    open_issues_count: r.open_issues_count ?? 0,
    size: r.size ?? 0,
    has_issues: r.has_issues !== false,
    has_discussions: !!r.has_discussions,
    has_wiki: !!r.has_wiki,
    created_at: r.created_at,
    updated_at: r.updated_at,
    pushed_at: r.pushed_at ?? null,
  };
}

interface RawContributor {
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
  type?: string;
}
interface RawCommit {
  sha: string;
  commit: {
    author?: { date?: string; name?: string } | null;
    committer?: { date?: string } | null;
    message: string;
  };
  author?: { login: string } | null;
}
interface RawPull {
  number: number;
  created_at: string;
  closed_at: string | null;
  merged_at: string | null;
  user?: { login: string } | null;
  author_association?: string;
}
interface RawIssue {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  comments: number;
  labels: (string | { name?: string })[];
  assignee?: unknown;
  assignees?: unknown[];
  pull_request?: unknown;
}
interface RawCommunity {
  health_percentage?: number;
  files?: Record<string, { html_url?: string } | null | undefined>;
}
interface RawRelease {
  tag_name: string;
  name: string | null;
  html_url: string;
  published_at: string | null;
  draft?: boolean;
}

const slimContributors = (list: RawContributor[]): RepoContributor[] =>
  list.map((c) => ({
    login: c.login,
    avatar_url: c.avatar_url,
    html_url: c.html_url,
    contributions: c.contributions,
    bot: c.type === "Bot" || /\[bot\]$/.test(c.login),
  }));

const slimCommits = (list: RawCommit[]): RepoCommit[] =>
  list.map((c) => ({
    sha: c.sha,
    date: c.commit.author?.date ?? c.commit.committer?.date ?? "",
    author: c.author?.login ?? c.commit.author?.name ?? null,
    message: c.commit.message.split("\n")[0].slice(0, 140),
  }));

const slimPulls = (list: RawPull[]): RepoPull[] =>
  list.map((p) => ({
    number: p.number,
    created_at: p.created_at,
    closed_at: p.closed_at,
    merged_at: p.merged_at,
    author: p.user?.login ?? null,
    association: p.author_association ?? "NONE",
  }));

/** GitHub lists pull requests among the issues. They become null, so a list of only pull requests isn't taken for an empty one. */
const slimIssues = (list: RawIssue[]): (RepoIssue | null)[] =>
  list.map((i) =>
    i.pull_request
      ? null
      : {
          number: i.number,
          title: i.title,
          html_url: i.html_url,
          created_at: i.created_at,
          comments: i.comments,
          labels: i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean),
          assigned: !!i.assignee || (i.assignees?.length ?? 0) > 0,
        },
  );

const slimReleases = (list: RawRelease[]): RepoRelease[] =>
  list
    .filter((r) => !r.draft)
    .map((r) => ({
      tag: r.tag_name,
      name: r.name,
      html_url: r.html_url,
      published_at: r.published_at,
    }));

/** Optional parts of the report: a failure (409 empty repo, 403 too large…) just leaves them null. */
async function optional<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    if (err instanceof GitHubApiError && (err.kind === "rate_limited" || err.kind === "unauthorized")) throw err;
    return null;
  }
}

/** Asked for by name when a repo has too many labels to list in one request. */
const COMMON_NEWCOMER_LABELS = ["good first issue", "help wanted"];

export async function fetchCommitActivity(fullName: string, opts?: RequestOptions): Promise<CommitWeek[]> {
  const repo = fullName.split("/").map(encodeURIComponent).join("/");
  const weeks = await request<CommitWeek[] | null>(`/repos/${repo}/stats/commit_activity`, {
    ...opts,
    notFoundMessage: "Commit statistics are unavailable for this repository.",
  });
  return weeks ?? [];
}

/** Loads a repository plus the activity data Repo Buddy scores (about 9–14 requests). */
export async function fetchRepoInsights(owner: string, name: string, opts?: RequestOptions): Promise<RepoInsights> {
  const ref = parseRepoRef(`${owner}/${name}`);
  if (!ref) throw new GitHubApiError("invalid", `"${owner}/${name}" isn't a valid repository name.`);
  const base = `/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}`;

  const repo = await request(
    base,
    { ...opts, notFoundMessage: "That repository doesn't exist or is private." },
    slimRepoDetails,
  );
  // Follow renames/transfers so the remaining calls hit the canonical repo.
  const canon = `/repos/${repo.full_name.split("/").map(encodeURIComponent).join("/")}`;

  /** Issues under the repo's own beginner / help-wanted labels, which may be older than the latest 100. */
  const labelledIssues = async (): Promise<(RepoIssue | null)[]> => {
    const labels = await request(`${canon}/labels?per_page=${PER_PAGE}`, opts, (list: { name: string }[]) =>
      list.map(({ name }) => ({ name })),
    );
    const names = [
      ...labels.filter((l) => BEGINNER_LABEL_RE.test(l.name)).slice(0, 2),
      ...labels.filter((l) => HELP_LABEL_RE.test(l.name)).slice(0, 1),
    ].map((l) => l.name);
    // A full page means there may be more labels. Reading them all could take many requests, and an unknown label just returns no issues.
    if (labels.length >= PER_PAGE) {
      const known = new Set(names.map((n) => n.toLowerCase()));
      names.push(...COMMON_NEWCOMER_LABELS.filter((n) => !known.has(n)));
    }
    const pages = await Promise.all(
      names.map((n) =>
        optional(request(`${canon}/issues?state=open&per_page=50&labels=${encodeURIComponent(n)}`, opts, slimIssues)),
      ),
    );
    return pages.flatMap((p) => p ?? []);
  };

  const [languages, contributors, commits, closedPulls, openIssues, labelled, community, releases] = await Promise.all([
    optional(request<Record<string, number>>(`${canon}/languages`, opts)),
    optional(request(`${canon}/contributors?per_page=100`, opts, slimContributors)),
    optional(request(`${canon}/commits?per_page=100`, opts, slimCommits)),
    optional(request(`${canon}/pulls?state=closed&sort=updated&direction=desc&per_page=50`, opts, slimPulls)),
    repo.has_issues
      ? optional(request(`${canon}/issues?state=open&sort=created&direction=desc&per_page=100`, opts, slimIssues))
      : Promise.resolve([]),
    repo.has_issues ? optional(labelledIssues()) : Promise.resolve([]),
    optional(request<RawCommunity>(`${canon}/community/profile`, opts)),
    optional(request(`${canon}/releases?per_page=5`, opts, slimReleases)),
  ]);

  const file = (k: string) => community?.files?.[k] ?? null;

  return {
    repo,
    languages: languages ?? {},
    contributors,
    commits,
    closedPulls,
    openIssues:
      openIssues === null && !labelled?.length
        ? null
        : [...(openIssues ?? []), ...(labelled ?? [])].filter(
            (i, idx, all): i is RepoIssue => i !== null && all.findIndex((x) => x?.number === i.number) === idx,
          ),
    community: community
      ? {
          health_percentage: community.health_percentage ?? 0,
          readme: !!file("readme"),
          contributing: file("contributing")?.html_url ?? null,
          code_of_conduct: !!file("code_of_conduct") || !!file("code_of_conduct_file"),
          license: !!file("license"),
          issue_template: !!file("issue_template"),
          pull_request_template: !!file("pull_request_template"),
        }
      : null,
    releases,
    fetchedAt: Date.now(),
  };
}

type RawSearchRepo = DiscoverRepo;

/** Repository search (used by Repo Buddy's discovery). Search has its own limit: 10/min anonymous, 30/min with a token. */
export async function searchRepositories(
  query: string,
  sort: "stars" | "forks" | "updated" | "help-wanted-issues" = "stars",
  opts?: RequestOptions,
): Promise<DiscoverResult> {
  const params = new URLSearchParams({
    q: query,
    sort,
    order: "desc",
    per_page: "24",
  });
  const body = await request<{ total_count: number; items: RawSearchRepo[] }>(`/search/repositories?${params}`, opts);
  return {
    total: body.total_count,
    items: body.items.map((r) => ({
      id: r.id,
      full_name: r.full_name,
      html_url: r.html_url,
      description: r.description ?? null,
      owner: { login: r.owner.login, avatar_url: r.owner.avatar_url },
      language: r.language ?? null,
      topics: (r.topics ?? []).slice(0, 4),
      stargazers_count: r.stargazers_count ?? 0,
      forks_count: r.forks_count ?? 0,
      open_issues_count: r.open_issues_count ?? 0,
      pushed_at: r.pushed_at ?? null,
    })),
  };
}

interface RawSearchIssue {
  id: number;
  number: number;
  title: string;
  html_url: string;
  repository_url: string;
  labels: (string | { name?: string })[];
  comments: number;
  created_at: string;
}

/**
 * Next page number for paginated issue search, or `undefined` when the current
 * page is empty, partial, or reaches `total` / GitHub's 1,000-result Search API cap.
 */
export function getNextIssueSearchPage(
  lastPage: DiscoverIssueResult,
  lastPageParam: number,
  perPage = ISSUE_SEARCH_PER_PAGE,
): number | undefined {
  if (lastPage.items.length === 0 || lastPage.items.length < perPage) return undefined;
  const accessibleTotal = Math.min(lastPage.total, SEARCH_MAX_RESULTS);
  if (lastPageParam * perPage >= accessibleTotal) return undefined;
  return lastPageParam + 1;
}

/** Issue search (used by Programs & organizations). Shares the search API's small limit. */
export async function searchIssues(
  query: string,
  opts?: RequestOptions,
  {
    sort = "created",
    order = "desc",
    page = 1,
    perPage = ISSUE_SEARCH_PER_PAGE,
  }: { page?: number; perPage?: number; sort?: "created" | "updated" | "comments"; order?: "asc" | "desc" } = {},
): Promise<DiscoverIssueResult> {
  const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
  if ((safePage - 1) * perPage >= SEARCH_MAX_RESULTS) {
    throw new GitHubApiError(
      "invalid",
      "GitHub Search only returns the first 1,000 results. Narrow the filters to see more.",
      422,
      null,
      "search",
    );
  }
  const params = new URLSearchParams({
    q: query,
    sort,
    order,
    per_page: String(perPage),
    page: String(safePage),
  });
  const body = await request<{ total_count: number; incomplete_results?: boolean; items: RawSearchIssue[] }>(`/search/issues?${params}`, opts);
  return {
    total: body.total_count,
    ...(body.incomplete_results ? { incomplete: true } : {}),
    items: body.items.map<DiscoverIssue>((i) => ({
      id: i.id,
      number: i.number,
      title: i.title,
      html_url: i.html_url,
      repo: i.repository_url.split("/").slice(-2).join("/"),
      labels: i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean),
      comments: i.comments,
      created_at: i.created_at,
    })),
  };
}

interface RawSearchPR extends RawSearchIssue {
  pull_request?: { merged_at?: string | null };
  author_association?: string;
}
interface RawMetaRepo {
  full_name: string;
  html_url: string;
  description: string | null;
  owner: { avatar_url: string };
  language: string | null;
  topics?: string[];
  stargazers_count: number;
}

/** How many of the most-contributed repos get metadata (one search, `repo:` qualifiers OR together). */
export const CONTRIBUTION_META_REPOS = 20;

/** The search API answers 422, not 404, for users that don't exist. */
function userSearchError(err: unknown): unknown {
  return err instanceof GitHubApiError && err.status === 422
    ? new GitHubApiError("not_found", "That GitHub user doesn't exist.", 422, err.rateLimit)
    : err;
}

/**
 * Merged pull requests a user opened on repositories they don't own, plus
 * metadata (stars, language, topics) for the repos they contributed to most.
 * Uses three search requests.
 */
export async function fetchContributions(username: string, opts?: RequestOptions): Promise<ContributionsData> {
  const login = normalizeUsername(username);
  if (!login) throw new GitHubApiError("invalid", `"${username}" isn't a valid GitHub username.`);
  const scope = `is:pr author:${login} -user:${login}`;
  const search = <T>(q: string, extra: Record<string, string> = {}) =>
    request<{ total_count: number; items: T[] }>(`/search/issues?${new URLSearchParams({ q, ...extra })}`, opts);

  let merged: { total_count: number; items: RawSearchPR[] };
  let open: { total_count: number };
  try {
    [merged, open] = await Promise.all([
      search<RawSearchPR>(`${scope} is:merged`, { sort: "created", order: "desc", per_page: "100" }),
      search<RawSearchPR>(`${scope} is:open`, { per_page: "1" }),
    ]);
  } catch (err) {
    throw userSearchError(err);
  }

  const prs = merged.items.map<ContributionPR>((i) => ({
    id: i.id,
    number: i.number,
    title: i.title,
    html_url: i.html_url,
    repo: i.repository_url.split("/").slice(-2).join("/"),
    labels: i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean),
    created_at: i.created_at,
    merged_at: i.pull_request?.merged_at ?? i.created_at,
    association: i.author_association ?? "NONE",
  }));

  const counts = new Map<string, number>();
  for (const p of prs) counts.set(p.repo, (counts.get(p.repo) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, CONTRIBUTION_META_REPOS).map(([r]) => r);

  const repos: Record<string, ContributionRepoMeta> = {};
  if (top.length > 0) {
    const meta = await optional(
      request<{ items: RawMetaRepo[] }>(
        `/search/repositories?${new URLSearchParams({ q: top.map((r) => `repo:${r}`).join(" "), per_page: "30" })}`,
        opts,
      ),
    );
    for (const r of meta?.items ?? []) {
      repos[r.full_name.toLowerCase()] = {
        full_name: r.full_name,
        html_url: r.html_url,
        description: r.description ?? null,
        owner_avatar: r.owner.avatar_url,
        language: r.language ?? null,
        topics: r.topics ?? [],
        stargazers_count: r.stargazers_count ?? 0,
      };
    }
  }

  return { login, totalMerged: merged.total_count, openCount: open.total_count, prs, repos, fetchedAt: Date.now() };
}

interface RawWorkItem {
  repository_url: string;
  state: string;
  state_reason?: string | null;
  created_at: string;
  closed_at: string | null;
  pull_request?: { merged_at?: string | null };
}

interface SearchPage<T> {
  total_count: number;
  incomplete_results?: boolean;
  items: T[];
}

function workOutcome(i: RawWorkItem): WorkOutcome {
  if (i.state !== "closed") return "open";
  if (i.pull_request) return i.pull_request.merged_at ? "done" : "dropped";
  // Issues closed before GitHub recorded reasons have none; GitHub shows them as completed.
  return !i.state_reason || i.state_reason === "completed" ? "done" : "dropped";
}

/**
 * Search returns at most 100 items a page, so active users need extra searches
 * for exact counts: 3 requests in total, up to 7.
 */
export async function fetchCollaboration(username: string, opts?: RequestOptions): Promise<CollaborationData> {
  const login = normalizeUsername(username);
  if (!login) throw new GitHubApiError("invalid", `"${username}" isn't a valid GitHub username.`);

  let incomplete = false;
  const search = async (q: string, perPage: number) => {
    const params = new URLSearchParams({ q: `is:public ${q}`, sort: "created", order: "desc", per_page: String(perPage) });
    const page = await request<SearchPage<RawWorkItem>>(`/search/issues?${params}`, opts);
    if (page.incomplete_results) incomplete = true;
    return page;
  };

  const loadSet = async (scope: string, doneQualifier: string): Promise<WorkSet> => {
    const page = await search(scope, PER_PAGE);
    const items = page.items.map<WorkItem>((i) => ({
      repo: i.repository_url.split("/").slice(-2).join("/"),
      created_at: i.created_at,
      closed_at: i.closed_at ?? null,
      outcome: workOutcome(i),
    }));
    if (items.length >= page.total_count) {
      const count = (o: WorkOutcome) => items.filter((i) => i.outcome === o).length;
      return { total: items.length, open: count("open"), done: count("done"), items };
    }
    const [open, done] = await Promise.all([search(`${scope} is:open`, 1), search(`${scope} ${doneQualifier}`, 1)]);
    return { total: page.total_count, open: open.total_count, done: done.total_count, items };
  };

  try {
    const [pulls, issues, reviewed] = await Promise.all([
      loadSet(`is:pr author:${login}`, "is:merged"),
      loadSet(`is:issue author:${login}`, "is:closed reason:completed"),
      optional(search(`is:pr reviewed-by:${login} -author:${login}`, 1)),
    ]);
    return { login, pulls, issues, reviewed: reviewed?.total_count ?? null, incomplete, fetchedAt: Date.now() };
  } catch (err) {
    throw userSearchError(err);
  }
}

/** Keep only what the activity feed shows. A raw event has the whole issue, comment or release in it. */
function slimEvent(e: GitHubEvent): GitHubEvent {
  const slim = { id: e.id, type: e.type, repo: { name: e.repo.name }, created_at: e.created_at };
  if (!e.payload) return slim;
  const { action, size, commits, ref, ref_type, pull_request: pr, issue, release } = e.payload;
  return {
    ...slim,
    payload: {
      action,
      size: size ?? commits?.length,
      ref,
      ref_type,
      pull_request: pr && { number: pr.number, title: pr.title, merged: pr.merged, html_url: pr.html_url },
      issue: issue && { number: issue.number, title: issue.title, html_url: issue.html_url },
      release: release && { tag_name: release.tag_name, name: release.name, html_url: release.html_url },
    },
  };
}

/** Recent public activity for a user (1 request, up to 30 events). */
export async function fetchEvents(rawUsername: string, opts: RequestOptions = {}): Promise<GitHubEvent[]> {
  const username = normalizeUsername(rawUsername);
  if (!username) {
    throw new GitHubApiError("invalid", "Enter a valid GitHub username (letters, numbers and hyphens).");
  }
  return request(
    `/users/${encodeURIComponent(username)}/events/public?per_page=30`,
    opts,
    (events: GitHubEvent[]) => (Array.isArray(events) ? events.map(slimEvent) : []),
  );
}

/** Current rate-limit status. This endpoint does not count against the limit. */
export async function fetchRateLimit(opts?: RequestOptions): Promise<RateLimitInfo> {
  const body = await request<{
    resources: { core: { limit: number; remaining: number; reset: number } };
  }>("/rate_limit", opts);
  const core = body.resources.core;
  return {
    limit: core.limit,
    remaining: core.remaining,
    resetAt: core.reset * 1000,
  };
}

/** Human-friendly message for any error thrown while loading a profile. */
export function describeError(err: unknown): string {
  if (err instanceof GitHubApiError) {
    if (err.kind === "rate_limited" && err.rateLimit) {
      const mins = Math.max(1, Math.ceil((err.rateLimit.resetAt - Date.now()) / 60000));
      const bucket = err.resource === "search" ? "search" : "API";
      return `GitHub's ${bucket} rate limit was reached. It resets in about ${mins} minute${mins === 1 ? "" : "s"}.`;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}

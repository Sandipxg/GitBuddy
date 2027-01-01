/** Subset of the GitHub REST `GET /users/{username}` response used by the app. */
export interface GitHubUser {
  login: string;
  id: number;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  email: string | null;
  twitter_username?: string | null;
  hireable?: boolean | null;
  type?: string;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

export interface GitHubLicense {
  key: string;
  name: string;
  spdx_id: string | null;
}

/** Subset of the GitHub REST repository object used by the app. */
export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived?: boolean;
  language: string | null;
  topics?: string[];
  homepage: string | null;
  license: GitHubLicense | null;
  stargazers_count: number;
  forks_count: number;
  watchers_count: number;
  open_issues_count: number;
  size: number;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
}

export interface GitHubProfile {
  user: GitHubUser;
  repos: GitHubRepo[];
  /** True when the user has more public repos than were fetched. */
  reposTruncated: boolean;
}

/** Subset of `GET /users/{username}/events/public` used for the recent activity feed. */
export interface GitHubEvent {
  id: string;
  type: string;
  repo: { name: string };
  created_at: string;
  payload?: {
    action?: string;
    size?: number;
    commits?: { sha?: string }[];
    ref?: string | null;
    ref_type?: string;
    pull_request?: { number?: number; title?: string; merged?: boolean; html_url?: string };
    issue?: { number?: number; title?: string; html_url?: string };
    release?: { tag_name?: string; name?: string | null; html_url?: string };
  };
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  /** Epoch milliseconds when the limit resets. */
  resetAt: number;
}

/* ----------------------------------------------------------------------------
 * Repo Buddy
 * ------------------------------------------------------------------------- */

export interface RepoOwner {
  login: string;
  avatar_url: string;
  type?: string;
}

/** Subset of `GET /repos/{owner}/{repo}` used by Repo Buddy. */
export interface RepoDetails {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  owner: RepoOwner;
  fork: boolean;
  archived: boolean;
  disabled: boolean;
  parent_full_name: string | null;
  language: string | null;
  topics: string[];
  license: GitHubLicense | null;
  default_branch: string;
  stargazers_count: number;
  forks_count: number;
  subscribers_count: number;
  /** Open issues plus open pull requests (GitHub counts both). */
  open_issues_count: number;
  size: number;
  has_issues: boolean;
  has_discussions: boolean;
  has_wiki: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
}

export interface RepoContributor {
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
  bot: boolean;
}

/** GitHub groups daily counts into Sunday-starting weeks, using Unix seconds. */
export interface CommitWeek {
  week: number;
  days: number[];
}

export interface RepoCommit {
  sha: string;
  date: string;
  author: string | null;
  message: string;
}

export interface RepoPull {
  number: number;
  created_at: string;
  closed_at: string | null;
  merged_at: string | null;
  author: string | null;
  /** GitHub's author_association (OWNER, MEMBER, COLLABORATOR, CONTRIBUTOR, FIRST_TIME_CONTRIBUTOR, NONE…). */
  association: string;
}

export interface RepoIssue {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  comments: number;
  labels: string[];
  assigned: boolean;
}

export interface RepoCommunity {
  health_percentage: number;
  readme: boolean;
  contributing: string | null;
  code_of_conduct: boolean;
  license: boolean;
  issue_template: boolean;
  pull_request_template: boolean;
}

export interface RepoRelease {
  tag: string;
  name: string | null;
  html_url: string;
  published_at: string | null;
}

/** Everything Repo Buddy loads for one repository. Optional parts are null when GitHub didn't return them. */
export interface RepoInsights {
  repo: RepoDetails;
  languages: Record<string, number>;
  contributors: RepoContributor[] | null;
  commits: RepoCommit[] | null;
  closedPulls: RepoPull[] | null;
  openIssues: RepoIssue[] | null;
  community: RepoCommunity | null;
  releases: RepoRelease[] | null;
  fetchedAt: number;
}

/** Repository as returned by the search API (trimmed). */
export interface DiscoverRepo {
  id: number;
  full_name: string;
  html_url: string;
  description: string | null;
  owner: RepoOwner;
  language: string | null;
  topics: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  pushed_at: string | null;
}

export interface DiscoverResult {
  total: number;
  items: DiscoverRepo[];
}

/** Issue as returned by the issue search API (trimmed). */
export interface DiscoverIssue {
  id: number;
  number: number;
  title: string;
  html_url: string;
  /** "owner/repo" */
  repo: string;
  labels: string[];
  comments: number;
  created_at: string;
}

export interface DiscoverIssueResult {
  incomplete?: boolean;
  total: number;
  items: DiscoverIssue[];
}

/* ----------------------------------------------------------------------------
 * Contributions (merged PRs to other people's repositories)
 * ------------------------------------------------------------------------- */

export interface ContributionPR {
  id: number;
  number: number;
  title: string;
  html_url: string;
  /** "owner/repo" */
  repo: string;
  labels: string[];
  created_at: string;
  merged_at: string;
  association: string;
}

export interface ContributionRepoMeta {
  full_name: string;
  html_url: string;
  description: string | null;
  owner_avatar: string;
  language: string | null;
  topics: string[];
  stargazers_count: number;
}

export interface ContributionsData {
  login: string;
  /** Total merged PRs to repositories the user doesn't own (may exceed `prs.length`). */
  totalMerged: number;
  openCount: number;
  /** Most recent merged PRs (up to 100). */
  prs: ContributionPR[];
  /** Metadata for the most-contributed repositories, keyed by lower-case full name. */
  repos: Record<string, ContributionRepoMeta>;
  fetchedAt: number;
}

/* ----------------------------------------------------------------------------
 * Issue & PR analytics
 * ------------------------------------------------------------------------- */

/** `done`: PR merged or issue completed. `dropped`: closed any other way. */
export type WorkOutcome = "open" | "done" | "dropped";

export interface WorkItem {
  repo: string;
  created_at: string;
  closed_at: string | null;
  outcome: WorkOutcome;
}

export interface WorkSet {
  total: number;
  open: number;
  done: number;
  /** The latest 100 at most, while the counts above are exact. */
  items: WorkItem[];
}

export interface CollaborationData {
  login: string;
  pulls: WorkSet;
  issues: WorkSet;
  reviewed: number | null;
  incomplete: boolean;
  fetchedAt: number;
}

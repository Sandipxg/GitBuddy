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

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  /** Epoch milliseconds when the limit resets. */
  resetAt: number;
}

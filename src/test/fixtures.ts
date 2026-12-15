import type { GitHubRepo, GitHubUser } from "../lib/types";

let nextId = 1;
export function repo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  const id = nextId++;
  return {
    id,
    name: `repo-${id}`,
    full_name: `me/repo-${id}`,
    html_url: `https://github.com/me/repo-${id}`,
    description: null,
    fork: false,
    language: null,
    homepage: null,
    license: null,
    stargazers_count: 0,
    forks_count: 0,
    watchers_count: 0,
    open_issues_count: 0,
    size: 0,
    created_at: "2020-01-01T00:00:00Z",
    updated_at: "2020-01-01T00:00:00Z",
    pushed_at: "2020-01-01T00:00:00Z",
    ...overrides,
  };
}

export function user(overrides: Partial<GitHubUser> = {}): GitHubUser {
  return {
    login: "octocat",
    id: 1,
    name: "The Octocat",
    avatar_url: "https://avatars.githubusercontent.com/u/1",
    html_url: "https://github.com/octocat",
    bio: null,
    company: null,
    blog: null,
    location: null,
    email: null,
    public_repos: 0,
    public_gists: 0,
    followers: 0,
    following: 0,
    created_at: "2015-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

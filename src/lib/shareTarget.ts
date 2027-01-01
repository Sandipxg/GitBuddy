import { parseRoute } from "./router";

export interface SharedTarget {
  /** What the link opens, in words: "@octocat's profile analysis". */
  label: string;
  /** GitHub accounts to show, for avatars. */
  accounts: string[];
}

/** What a shared GitBuddy link points at, or null for links that aren't about someone or something. */
export function sharedTarget(path: string): SharedTarget | null {
  const [pathname, search = ""] = path.split("?");
  const route = parseRoute(pathname, search ? `?${search}` : "");
  switch (route.name) {
    case "analyze":
      return route.username ? { label: `@${route.username}'s profile analysis`, accounts: [route.username] } : null;
    case "compare":
      return route.first && route.second ? { label: `@${route.first} vs @${route.second}`, accounts: [route.first, route.second] } : null;
    case "contributions":
      return route.username ? { label: `@${route.username}'s open-source contributions`, accounts: [route.username] } : null;
    case "wrap":
      return route.username
        ? { label: `@${route.username}'s ${route.year ? `${route.year} ` : ""}GitHub Wrap`, accounts: [route.username] }
        : null;
    case "card":
      return { label: `@${route.username}'s GitBuddy card`, accounts: [route.username] };
    case "repo":
      return route.owner && route.repo ? { label: `the Repo Buddy report for ${route.owner}/${route.repo}`, accounts: [route.owner] } : null;
    case "repoCompare":
      return route.first && route.second
        ? { label: `${route.first} vs ${route.second} on Repo Buddy`, accounts: [route.first.split("/")[0], route.second.split("/")[0]] }
        : null;
    default:
      return null;
  }
}

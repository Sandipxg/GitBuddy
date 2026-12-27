export function isSameOriginApiRequest({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) {
  return sameOrigin && (url.pathname === "/api" || url.pathname.startsWith("/api/"));
}

export function isCacheableGithubApiRequest({ url, request }: { url: URL; request: Request }) {
  if (url.origin !== "https://api.github.com") return false;
  return !request.headers.has("Authorization");
}

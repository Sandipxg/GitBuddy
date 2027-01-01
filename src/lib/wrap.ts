/**
 * GitHub Wrap in the browser (T-045): one GraphQL request with the signed-in
 * user's own token. The query and the number crunching live in
 * src/server/wrapData.ts, shared with the server that saves snapshots for
 * link previews.
 */
import { GitHubApiError } from "./github";
import { buildWrap, fetchWrapUser, WrapFetchError, type Wrap } from "../server/wrapData";

export * from "../server/wrapData";

export interface WrapRequest {
  token: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  now?: Date;
}

export async function fetchWrap(login: string, year: number, opts: WrapRequest): Promise<Wrap> {
  if (!opts.token) throw new GitHubApiError("unauthorized", "Sign in with GitHub to see a wrap.", 401);
  try {
    const { user } = await fetchWrapUser(login, year, opts);
    return buildWrap(user, year, opts.now);
  } catch (err) {
    if (err instanceof WrapFetchError) throw new GitHubApiError(err.kind, err.message, err.status);
    throw err;
  }
}

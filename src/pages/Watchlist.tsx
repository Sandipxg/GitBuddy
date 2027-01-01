import { useQuery } from "@tanstack/react-query";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { onNavClick } from "../lib/navClick";
import { buildPath } from "../lib/router";
import { fetchWatchlist, newIssues } from "../lib/watchlist";
import { useGithubToken } from "../stores/auth";
import { useRateLimit } from "../stores/settings";
import { useWatchlist } from "../stores/watchlist";
import "./Watchlist.css";

export default function Watchlist() {
  useDocumentTitle("Watchlist");
  const { account, watches, toggle } = useWatchlist();
  const token = useGithubToken();
  const onRateLimit = useRateLimit((s) => s.setRateLimit);
  const query = useQuery({
    queryKey: ["watchlist", account, watches.map((w) => w.fullName)],
    queryFn: ({ signal }) => fetchWatchlist(watches, { token, signal, onRateLimit }),
    enabled: watches.length > 0,
    // Removing a watch offline should keep the remaining results visible.
    placeholderData: (previous, previousQuery) => {
      const key = previousQuery?.queryKey;
      const names = key?.[2];
      if (key?.[1] === account && Array.isArray(names) && watches.every((w) => names.includes(w.fullName))) {
        return previous;
      }
    },
    staleTime: 0,
  });
  const repoBuddy = { name: "repo", owner: null, repo: null } as const;

  return (
    <div className="dashboard">
      <section className="hero hero--compact">
        <span className="eyebrow">Repo Buddy</span>
        <h1>Watchlist</h1>
        <p>Beginner issues opened since you last viewed each repository in Repo Buddy.</p>
      </section>
      <section className="content watchlist" aria-label="Watched repositories">
        {!watches.length ? (
          <p>Open a repository in <a href="/repo" onClick={onNavClick(repoBuddy)}>Repo Buddy</a> and choose Watch to get started.</p>
        ) : (
          <>
            {query.isFetching && <p role="status">Checking for new issues…</p>}
            {(query.isPaused || query.isError) && (
              <p role="status">
                {query.data ? "Showing saved results. " : "Could not load issues. "}
                <button className="chip" type="button" onClick={() => query.refetch()}>Retry</button>
              </p>
            )}
            {watches.map((watch) => {
              const [owner, repo] = watch.fullName.split("/");
              const route = { name: "repo", owner, repo } as const;
              const issues = query.data && newIssues(watch, query.data.issues);
              const partial = query.data?.incomplete.includes(watch.fullName);
              return (
                <article key={watch.fullName} className="profile-card">
                  <header>
                    <h2><a href={buildPath(route)} onClick={onNavClick(route)}>{watch.fullName}</a></h2>
                    <button className="chip" type="button" onClick={() => toggle(account, watch.fullName)}>Unwatch</button>
                  </header>
                  {issues && <p>{partial && "At least "}{issues.length} new since last visit</p>}
                  {issues?.map((issue) => (
                    <a key={issue.id} href={issue.html_url} target="_blank" rel="noreferrer">
                      #{issue.number} {issue.title}
                    </a>
                  ))}
                </article>
              );
            })}
          </>
        )}
      </section>
    </div>
  );
}

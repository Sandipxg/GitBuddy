import RepoSearchBar from "../components/repo/RepoSearchBar";
import RepoReport from "../components/repo/RepoReport";
import RepoDiscover from "../components/repo/RepoDiscover";
import ShareButton from "../components/ShareButton";
import { RecentRepos } from "../components/RecentSearches";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { absoluteUrl, navigate } from "../lib/router";

const EXAMPLES: [string, string][] = [
  ["freeCodeCamp", "freeCodeCamp"],
  ["vercel", "next.js"],
  ["excalidraw", "excalidraw"],
  ["rust-lang", "rustlings"],
];

export default function RepoBuddy({ owner, repo }: { owner: string | null; repo: string | null }) {
  const fullName = owner && repo ? `${owner}/${repo}` : null;
  useDocumentTitle(fullName ? `${fullName} · Repo Buddy` : "Repo Buddy");

  return (
    <div className="dashboard repo-buddy">
      <section className={`hero${fullName ? " hero--compact" : ""}`}>
        <span className="eyebrow">Repo Buddy</span>
        <h1>Is this repo a good first contribution?</h1>
        <p>
          Analytics for any public repository, and an honest verdict on whether a beginner should contribute: activity,
          maintainer response, newcomer issues and docs.
        </p>

        <RepoSearchBar
          key={fullName ?? ""}
          initialValue={fullName ?? ""}
          autoFocus={!fullName}
          onSearch={(o, r) => navigate({ name: "repo", owner: o, repo: r })}
        />
        {!fullName && (
          <div className="home-examples">
            <span>Try</span>
            {EXAMPLES.map(([o, r]) => (
              <button key={`${o}/${r}`} type="button" className="chip" onClick={() => navigate({ name: "repo", owner: o, repo: r })}>
                {o}/{r}
              </button>
            ))}
          </div>
        )}
        <RecentRepos exclude={fullName} />

        {fullName && (
          <div className="hero-pdf-row">
            <ShareButton url={absoluteUrl({ name: "repo", owner, repo })} title={`${fullName} on Repo Buddy`} />
            <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "repoCompare", first: fullName, second: null })}>
              Compare with another repo
            </button>
            <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "repo", owner: null, repo: null })}>
              Find other projects
            </button>
          </div>
        )}
      </section>

      {owner && repo ? (
        <section className="content">
          <RepoReport key={fullName} owner={owner} repo={repo} />
        </section>
      ) : (
        <section className="content">
          <RepoDiscover />
        </section>
      )}
    </div>
  );
}

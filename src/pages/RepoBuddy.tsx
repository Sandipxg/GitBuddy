import RepoSearchBar from "../components/repo/RepoSearchBar";
import RepoReport from "../components/repo/RepoReport";
import RepoDiscover from "../components/repo/RepoDiscover";
import ShareButton from "../components/ShareButton";
import { RecentRepos } from "../components/RecentSearches";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { absoluteUrl, navigate } from "../lib/router";
import { PROGRAMS } from "../lib/programs";

const EXAMPLES: [string, string][] = [
  ["freeCodeCamp", "freeCodeCamp"],
  ["vercel", "next.js"],
  ["excalidraw", "excalidraw"],
  ["rust-lang", "rustlings"],
];

const CRITERIA = [
  { icon: "⚡", title: "Activity", max: 25, text: "How recently and how often code lands on the default branch." },
  { icon: "🤝", title: "Maintainers", max: 20, text: "Share of PRs merged, how fast they merge, and whether outsiders get merged." },
  { icon: "🌱", title: "Newcomer issues", max: 20, text: "Unassigned issues labelled good first issue, beginner, easy or help wanted." },
  { icon: "📘", title: "Contributor docs", max: 20, text: "README, contributing guide, licence, code of conduct and templates." },
  { icon: "👥", title: "Community", max: 15, text: "Number of contributors and people committing in the last 90 days." },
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
          <div className="repo-criteria" aria-label="How Repo Buddy scores a repository">
            {CRITERIA.map((c) => (
              <article key={c.title} className="feature-card">
                <span className="feature-card__icon" aria-hidden>
                  {c.icon}
                </span>
                <h3>
                  {c.title} <small>{c.max} pts</small>
                </h3>
                <p>{c.text}</p>
              </article>
            ))}
          </div>
          <div className="repo-programs-strip">
            <div>
              <h2>Contribute through a program</h2>
              <p>GSoC, GSSoC, CNCF, Hacktoberfest and more, or any GitHub organization.</p>
            </div>
            <div className="repo-presets">
              {PROGRAMS.map((p) => (
                <button key={p.id} type="button" className="chip" onClick={() => navigate({ name: "programs", id: p.id, org: null })}>
                  {p.icon} {p.short}
                </button>
              ))}
              <button type="button" className="chip chip--accent" onClick={() => navigate({ name: "programs", id: null, org: null })}>
                Any organization →
              </button>
              <button type="button" className="chip chip--accent" onClick={() => navigate({ name: "repoCompare", first: null, second: null })}>
                ⚖ Compare two repos →
              </button>
            </div>
          </div>
          <RepoDiscover />
        </section>
      )}
    </div>
  );
}

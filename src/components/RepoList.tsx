import { buildPath, navigate } from "../lib/router";
import { useMemo, useState } from "react";
import { languageColor } from "../lib/languageColors";
import { formatNumber, formatSizeKb } from "../lib/format";
import { RelativeTime } from "./RelativeTime";
import type { GitHubRepo } from "../lib/types";

type SortKey = "stars" | "forks" | "updated" | "size" | "name";
const PAGE = 6;

const SORTERS: Record<SortKey, (a: GitHubRepo, b: GitHubRepo) => number> = {
  stars: (a, b) => b.stargazers_count - a.stargazers_count,
  forks: (a, b) => b.forks_count - a.forks_count,
  updated: (a, b) => Date.parse(b.pushed_at ?? b.updated_at) - Date.parse(a.pushed_at ?? a.updated_at),
  size: (a, b) => b.size - a.size,
  name: (a, b) => a.name.localeCompare(b.name),
};

export default function RepoList({ repos }: { repos: GitHubRepo[] }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("stars");
  const [language, setLanguage] = useState("all");
  const [hideForks, setHideForks] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE);

  const languages = useMemo(
    () => [...new Set(repos.map((r) => r.language).filter((l): l is string => !!l))].sort(),
    [repos],
  );

  const sortedRepos = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return repos
      .filter((repo) => {
        if (hideForks && repo.fork) return false;
        if (language !== "all" && repo.language !== language) return false;
        if (!term) return true;
        return (
          repo.name.toLowerCase().includes(term) ||
          repo.description?.toLowerCase().includes(term) ||
          repo.topics?.some((t) => t.includes(term))
        );
      })
      .sort(SORTERS[sortBy]);
  }, [repos, searchTerm, hideForks, language, sortBy]);

  if (repos.length === 0) {
    return <p className="empty-panel-message">No repositories available.</p>;
  }

  const displayedRepos = sortedRepos.slice(0, visibleCount);
  const resetPaging = () => setVisibleCount(PAGE);

  return (
    <div className="repo-list-container">
      <div className="repo-header-row">
        <h3>
          Repositories <span className="count-pill">{sortedRepos.length}</span>
        </h3>
        <div className="repo-controls">
          <input
            type="search"
            placeholder="Search name, description, topic…"
            aria-label="Search repositories"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              resetPaging();
            }}
            className="repo-search-input"
          />
          <select
            aria-label="Filter by language"
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              resetPaging();
            }}
            className="repo-sort-select"
          >
            <option value="all">All languages</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort repositories"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="repo-sort-select"
          >
            <option value="stars">Most stars</option>
            <option value="forks">Most forks</option>
            <option value="updated">Recently pushed</option>
            <option value="size">Largest</option>
            <option value="name">Name (A–Z)</option>
          </select>
          <label className="repo-toggle">
            <input
              type="checkbox"
              checked={hideForks}
              onChange={(e) => {
                setHideForks(e.target.checked);
                resetPaging();
              }}
            />
            Hide forks
          </label>
        </div>
      </div>

      <div className="repo-list">
        {displayedRepos.map((repo) => (
          <article key={repo.id} className="repo-item">
            <div className="repo-copy">
              <div className="repo-title-row">
                <a href={repo.html_url} target="_blank" rel="noreferrer">
                  {repo.name}
                </a>
                {repo.fork && <span className="repo-tag">fork</span>}
                {repo.archived && <span className="repo-tag repo-tag--warn">archived</span>}
                {!repo.fork && !repo.archived && (
                  <a
                    className="repo-buddy-link"
                    href={buildPath({ name: "repo", owner: repo.full_name.split("/")[0], repo: repo.name })}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      navigate({ name: "repo", owner: repo.full_name.split("/")[0], repo: repo.name });
                    }}
                    title="Analyse this repository with Repo Buddy"
                    data-pdf-hide
                  >
                    Repo Buddy →
                  </a>
                )}
              </div>
              <p>{repo.description || "No description provided"}</p>
              {repo.topics && repo.topics.length > 0 && (
                <div className="repo-topics">
                  {repo.topics.slice(0, 5).map((t) => (
                    <span key={t} className="repo-topic">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="repo-meta-row">
              <div className="repo-left-meta">
                {repo.language && (
                  <span className="repo-lang">
                    <span className="lang-dot" style={{ backgroundColor: languageColor(repo.language) }} />
                    {repo.language}
                  </span>
                )}
                {repo.size > 0 && <span className="repo-size">{formatSizeKb(repo.size)}</span>}
                {repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION" && (
                  <span className="repo-size">{repo.license.spdx_id}</span>
                )}
              </div>
              <div className="repo-right-meta">
                <div className="repo-stats">
                  <span title="Stars">★ {formatNumber(repo.stargazers_count)}</span>
                  <span title="Forks">⑂ {formatNumber(repo.forks_count)}</span>
                </div>
                <span className="repo-date" title={new Date(repo.pushed_at ?? repo.updated_at).toLocaleString()}>
                  Pushed <RelativeTime date={repo.pushed_at ?? repo.updated_at} />
                </span>
              </div>
            </div>
          </article>
        ))}
        {sortedRepos.length === 0 && <p className="empty-panel-message">No matching repositories found.</p>}
      </div>

      {sortedRepos.length > PAGE && (
        <div className="repo-pagination-controls">
          {visibleCount < sortedRepos.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => Math.min(prev + PAGE, sortedRepos.length))}
              className="repo-page-btn"
            >
              Show more ({sortedRepos.length - visibleCount} left)
            </button>
          )}
          {visibleCount > PAGE && (
            <button type="button" onClick={resetPaging} className="repo-page-btn repo-page-btn--secondary">
              Show less
            </button>
          )}
        </div>
      )}
    </div>
  );
}

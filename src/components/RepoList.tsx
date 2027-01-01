import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import RepoCard from "./RepoCard";
import VirtualRepoGrid from "./VirtualRepoGrid";
import type { GitHubRepo } from "../lib/types";

type SortKey = "stars" | "forks" | "updated" | "size" | "name";
const PAGE = 6;
/** Longer lists are virtualized. */
const VIRTUALIZE_ABOVE = 60;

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
  const [showAll, setShowAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const displayedRepos = showAll ? sortedRepos : sortedRepos.slice(0, PAGE);
  const resetPaging = () => setShowAll(false);
  const showMore = () => {
    flushSync(() => setShowAll(true));
    // The button is now below the last repository. Focus carries on at the first new one instead.
    containerRef.current?.querySelector<HTMLElement>(`.repo-item:nth-child(${PAGE + 1}) a`)?.focus({ preventScroll: true });
  };

  return (
    <div className="repo-list-container" ref={containerRef}>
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

      {displayedRepos.length > VIRTUALIZE_ABOVE ? (
        // A new order gets a new grid. Browsers would scroll along with a card that moves far away.
        <VirtualRepoGrid key={sortBy} repos={displayedRepos} />
      ) : (
        <div className="repo-list">
          {displayedRepos.map((repo) => (
            <RepoCard key={repo.id} repo={repo} />
          ))}
          {sortedRepos.length === 0 && <p className="empty-panel-message">No matching repositories found.</p>}
        </div>
      )}

      {sortedRepos.length > PAGE && (
        <div className="repo-pagination-controls">
          {showAll ? (
            <button type="button" onClick={resetPaging} className="repo-page-btn repo-page-btn--secondary">
              Show less
            </button>
          ) : (
            <button type="button" onClick={showMore} className="repo-page-btn">
              Show more ({sortedRepos.length - PAGE} left)
            </button>
          )}
        </div>
      )}
    </div>
  );
}

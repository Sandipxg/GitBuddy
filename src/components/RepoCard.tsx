import { memo, type ComponentProps } from "react";
import { languageColor } from "../lib/languageColors";
import { formatNumber, formatSizeKb } from "../lib/format";
import { buildPath, navigate } from "../lib/router";
import { RelativeTime } from "./RelativeTime";
import type { GitHubRepo } from "../lib/types";

interface Props extends ComponentProps<"article"> {
  repo: GitHubRepo;
}

/** One repository in the list. Memoized because the virtual grid re-renders on scroll while its cards stay the same. */
const RepoCard = memo(function RepoCard({ repo, ...rest }: Props) {
  return (
    <article className="repo-item" {...rest}>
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
  );
});

export default RepoCard;

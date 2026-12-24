import { navigate } from "../../lib/router";
import { formatCompact } from "../../lib/format";
import { RelativeTime } from "../RelativeTime";
import { languageColor } from "../../lib/languageColors";
import type { DiscoverRepo } from "../../lib/types";

/** One repository in discovery / program results, with a button to open its Repo Buddy report. */
export default function RepoResultCard({ repo: r }: { repo: DiscoverRepo }) {
  const [owner, repo] = r.full_name.split("/");
  return (
    <li className="repo-result">
      <div className="repo-result__top">
        <img src={r.owner.avatar_url} alt="" width={28} height={28} loading="lazy" referrerPolicy="no-referrer" />
        <a href={r.html_url} target="_blank" rel="noreferrer" title="Open on GitHub">
          {r.full_name}
        </a>
      </div>
      <p>{r.description || "No description provided."}</p>
      {r.topics.length > 0 && (
        <div className="rb-topics">
          {r.topics.map((t) => (
            <span key={t} className="rb-topic">
              {t}
            </span>
          ))}
        </div>
      )}
      <div className="repo-result__meta">
        {r.language && (
          <span>
            <span className="lang-dot" style={{ backgroundColor: languageColor(r.language) }} /> {r.language}
          </span>
        )}
        <span>★ {formatCompact(r.stargazers_count)}</span>
        <span>⑂ {formatCompact(r.forks_count)}</span>
        {r.pushed_at && <span>updated <RelativeTime date={r.pushed_at} /></span>}
      </div>
      <button type="button" className="repo-result__cta" onClick={() => navigate({ name: "repo", owner, repo })}>
        Check with Repo Buddy →
      </button>
    </li>
  );
}

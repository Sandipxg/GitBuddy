import { achievements } from "../lib/insights";
import { topRepositories } from "../lib/analytics";
import { languageColor } from "../lib/languageColors";
import { formatCompact } from "../lib/format";
import type { GitHubProfile } from "../lib/types";

/** Achievement badges plus the three most popular repositories. */
export default function Highlights({ profile }: { profile: GitHubProfile }) {
  const badges = achievements(profile);
  const top = topRepositories(profile.repos.filter((r) => !r.fork), 3);
  if (badges.length === 0 && top.length === 0) return null;

  return (
    <div className="card-vignette analysis-span-2 highlights">
      {badges.length > 0 && (
        <>
          <h3>Highlights</h3>
          <ul className="achievement-list">
            {badges.map((a) => (
              <li key={a.id} className="achievement" title={a.detail}>
                <span className="achievement__icon" aria-hidden>
                  {a.icon}
                </span>
                <span>
                  <strong>{a.title}</strong>
                  <small>{a.detail}</small>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {top.length > 0 && (
        <>
          <h3 className="highlights__subtitle">Top repositories</h3>
          <ol className="top-repos">
            {top.map((r, i) => (
              <li key={r.id} className="top-repo">
                <span className="top-repo__rank">#{i + 1}</span>
                <div className="top-repo__body">
                  <a href={r.html_url} target="_blank" rel="noreferrer">
                    {r.name}
                  </a>
                  <p>{r.description || "No description provided"}</p>
                  <div className="top-repo__meta">
                    {r.language && (
                      <span>
                        <span className="lang-dot" style={{ backgroundColor: languageColor(r.language) }} /> {r.language}
                      </span>
                    )}
                    <span>★ {formatCompact(r.stargazers_count)}</span>
                    <span>⑂ {formatCompact(r.forks_count)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

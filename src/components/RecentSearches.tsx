import { navigate } from "../lib/router";
import { useRecents } from "../stores/recents";

export function RecentProfiles({ exclude }: { exclude?: string | null }) {
  const profiles = useRecents((s) => s.profiles).filter(
    (p) => !exclude || p.login.toLowerCase() !== exclude.toLowerCase(),
  );
  const remove = useRecents((s) => s.remove);
  if (profiles.length === 0) return null;

  return (
    <div className="recents" aria-label="Recently analyzed">
      <span className="recents__label">Recent</span>
      <ul className="recents__list">
        {profiles.map((p) => (
          <li key={p.login} className="recent-chip">
            <button type="button" onClick={() => navigate({ name: "analyze", username: p.login })} title={p.name ?? p.login}>
              <img src={p.avatarUrl} alt="" width={20} height={20} referrerPolicy="no-referrer" />
              {p.login}
            </button>
            <button type="button" className="recent-chip__remove" aria-label={`Remove ${p.login} from recents`} onClick={() => remove(p.login)}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RecentComparisons() {
  const comparisons = useRecents((s) => s.comparisons);
  if (comparisons.length === 0) return null;
  return (
    <div className="recents" aria-label="Recent comparisons">
      <span className="recents__label">Recent</span>
      <ul className="recents__list">
        {comparisons.map((c) => (
          <li key={`${c.first}|${c.second}`} className="recent-chip">
            <button type="button" onClick={() => navigate({ name: "compare", first: c.first, second: c.second })}>
              {c.first} <span className="recent-chip__vs">vs</span> {c.second}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RecentRepos({ exclude }: { exclude?: string | null }) {
  const repos = useRecents((s) => s.repos).filter(
    (r) => !exclude || r.fullName.toLowerCase() !== exclude.toLowerCase(),
  );
  const remove = useRecents((s) => s.removeRepo);
  if (repos.length === 0) return null;
  return (
    <div className="recents" aria-label="Recently checked repositories">
      <span className="recents__label">Recent</span>
      <ul className="recents__list">
        {repos.map((r) => {
          const [owner, repo] = r.fullName.split("/");
          return (
            <li key={r.fullName} className="recent-chip">
              <button type="button" onClick={() => navigate({ name: "repo", owner, repo })}>
                <img src={r.avatarUrl} alt="" width={20} height={20} referrerPolicy="no-referrer" />
                {r.fullName}
              </button>
              <button type="button" className="recent-chip__remove" aria-label={`Remove ${r.fullName} from recents`} onClick={() => remove(r.fullName)}>
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

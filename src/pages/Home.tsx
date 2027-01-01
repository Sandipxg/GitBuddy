import { useState, type CSSProperties } from "react";
import { ArrowRight, Search } from "lucide-react";
import { RecentComparisons, RecentProfiles, RecentRepos } from "../components/RecentSearches";
import { TOOLS } from "../components/tools";
import WrapTeaser from "../components/WrapTeaser";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { routeForQuery } from "../lib/search";
import { onNavClick } from "../lib/navClick";
import { buildPath, navigate, type Route } from "../lib/router";
import { useRecents } from "../stores/recents";
import { useDocumentTheme } from "../hooks/useDocumentTheme";
import SpotlightCard from "../components/reactbits/SpotlightCard/SpotlightCard";

const QUICK_STARTS: { label: string; to: Route }[] = [
  { label: "torvalds", to: { name: "analyze", username: "torvalds" } },
  { label: "gaearon vs yyx990803", to: { name: "compare", first: "gaearon", second: "yyx990803" } },
  { label: "excalidraw/excalidraw", to: { name: "repo", owner: "excalidraw", repo: "excalidraw" } },
  { label: "GSSoC issues", to: { name: "programs", id: "gssoc", org: null } },
  { label: "CNCF projects", to: { name: "programs", id: "cncf", org: null } },
];

function UniversalSearch() {
  const [value, setValue] = useState("");
  const target = routeForQuery(value);
  return (
    <form
      className="search-form home-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (target) navigate(target);
      }}
    >
      <div className="search-field">
        <Search className="search-field__icon" size={17} aria-hidden />
        <input
          aria-label="GitHub username or repository"
          placeholder="A username like torvalds, or a repo like vercel/next.js"
          value={value}
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setValue(e.target.value)}
        />
        {target && <span className="home-search__hint">{target.name === "repo" ? "Repo Buddy" : "Profile"}</span>}
      </div>
      <button type="submit" disabled={!target}>
        Go
      </button>
    </form>
  );
}

export default function Home() {
  const theme = useDocumentTheme();
  useDocumentTitle("Home");
  const hasRecents = useRecents((s) => s.profiles.length + s.repos.length + s.comparisons.length > 0);

  return (
    <div className="dashboard home">
      <section className="hero">
        <span className="eyebrow">Workspace</span>
        <h1>What do you want to explore?</h1>
        <p>Look up a developer or a repository, or pick a tool below.</p>
        <UniversalSearch />
        <div className="home-quick" aria-label="Quick starts">
          <span>Try</span>
          {QUICK_STARTS.map((q) => (
            <a key={q.label} className="chip" href={buildPath(q.to)} onClick={onNavClick(q.to)}>
              {q.label}
            </a>
          ))}
        </div>
      </section>

      <WrapTeaser variant="home" />

      <section aria-labelledby="tools-title">
        <div className="section-head">
          <h2 id="tools-title">Tools</h2>
        </div>
        <div className="tool-grid">
          {TOOLS.filter((t) => t.id !== "wrap").map((t) => {
            const Icon = t.icon;
            return (
              <SpotlightCard
                key={t.id}
                className="tool-card-spot"
                theme={theme}
                spotlightColor="rgba(255, 90, 31, 0.2)"
                style={{ "--tone": t.tone } as CSSProperties}
              >
                <a className="tool-card" href={buildPath(t.to)} onClick={onNavClick(t.to)}>
                  <span className="tool-card__icon" aria-hidden>
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <strong>{t.title}</strong>
                  <span className="tool-card__text">{t.text}</span>
                  <span className="tool-card__go" aria-hidden>
                    Open <ArrowRight size={14} />
                  </span>
                </a>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {hasRecents && (
        <section aria-labelledby="recent-title">
          <div className="section-head">
            <h2 id="recent-title">Recent</h2>
          </div>
          <div className="card-vignette home-recents">
            <RecentProfiles />
            <RecentRepos />
            <RecentComparisons />
          </div>
        </section>
      )}
    </div>
  );
}

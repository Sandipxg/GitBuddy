import { useState } from "react";
import { buildPath, navigate, type Route } from "../lib/router";
import GithubStar from "./GithubStar";
import ThemeToggle from "./ThemeToggle";
import RateLimitIndicator from "./RateLimitIndicator";
import SettingsDialog from "./SettingsDialog";

function NavLink({ to, active, children }: { to: Route; active: boolean; children: string }) {
  const href = buildPath(to);
  return (
    <a
      href={href}
      className={`app-nav__link${active ? " is-active" : ""}`}
      aria-current={active ? "page" : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

export default function AppHeader({ route }: { route: Route }) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <header className="app-header" data-pdf-hide>
      <div className="app-header__inner">
        <a
          href="/"
          className="app-logo"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            navigate({ name: "home" });
          }}
        >
          <span className="app-logo__mark" aria-hidden>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19V9" />
              <path d="M10 19V5" />
              <path d="M16 19v-7" />
              <path d="M22 19H2" />
            </svg>
          </span>
          <span>
            GitHub <strong>Analyzer</strong>
          </span>
        </a>

        <nav className="app-nav" aria-label="Main">
          <NavLink to={{ name: "analyze", username: null }} active={route.name === "analyze"}>
            Analyze
          </NavLink>
          <NavLink to={{ name: "compare", first: null, second: null }} active={route.name === "compare"}>
            Compare
          </NavLink>
          <NavLink to={{ name: "repo", owner: null, repo: null }} active={route.name === "repo" || route.name === "repoCompare"}>
            Repo Buddy
          </NavLink>
          <NavLink to={{ name: "programs", id: null, org: null }} active={route.name === "programs" || route.name === "contributions"}>
            Programs
          </NavLink>
        </nav>

        <div className="app-header__actions">
          <RateLimitIndicator onClick={() => setSettingsOpen(true)} />
          <button
            type="button"
            className="icon-button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            title="Settings (API token, cache)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <GithubStar />
          <ThemeToggle />
        </div>
      </div>
      {settingsOpen && <SettingsDialog open onClose={() => setSettingsOpen(false)} />}
    </header>
  );
}

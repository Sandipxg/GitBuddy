import { buildPath, type Route } from "../lib/router";
import { onNavClick } from "../lib/navClick";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const helpfulLinks: Array<{ label: string; route: Route }> = [
  { label: "Home", route: { name: "home" } },
  { label: "Leaderboard", route: { name: "leaderboard" } },
  { label: "Repo Buddy", route: { name: "repo", owner: null, repo: null } },
  { label: "Programs", route: { name: "programs", id: null, org: null } },
];

export default function NotFound() {
  useDocumentTitle("Page not found");

  return (
    <div className="dashboard not-found">
      <div className="not-found__card">
        <span className="eyebrow">Error 404</span>
        <h1>This page doesn't exist</h1>
        <p>The link may be broken, or the page may have moved.</p>
        <nav className="hero-pdf-row" aria-label="Explore GitBuddy">
          {helpfulLinks.map(({ label, route }, index) => (
            <a
              key={label}
              className={index === 0 ? "btn btn--primary" : "btn"}
              href={buildPath(route)}
              onClick={onNavClick(route)}
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}

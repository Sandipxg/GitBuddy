import { useEffect, useState, type ReactNode } from "react";
import {
  Award,
  BookOpenCheck,
  GitCompareArrows,
  House,
  Menu,
  Scale,
  Settings,
  Sparkles,
  Star,
  UserRoundSearch,
  X,
  type LucideIcon,
} from "lucide-react";
import { buildPath, type Route } from "../lib/router";
import { onNavClick } from "../lib/navClick";
import BrandMark from "./BrandMark";
import RateLimitIndicator from "./RateLimitIndicator";
import SettingsDialog from "./SettingsDialog";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";

interface NavItem {
  label: string;
  icon: LucideIcon;
  to: Route;
  match: Route["name"][];
}

const NAV: { title: string | null; items: NavItem[] }[] = [
  { title: null, items: [{ label: "Home", icon: House, to: { name: "home" }, match: ["home"] }] },
  {
    title: "Profiles",
    items: [
      { label: "Analyze profile", icon: UserRoundSearch, to: { name: "analyze", username: null }, match: ["analyze"] },
      { label: "Compare profiles", icon: Scale, to: { name: "compare", first: null, second: null }, match: ["compare"] },
    ],
  },
  {
    title: "Repositories",
    items: [
      { label: "Repo Buddy", icon: Sparkles, to: { name: "repo", owner: null, repo: null }, match: ["repo"] },
      { label: "Compare repos", icon: GitCompareArrows, to: { name: "repoCompare", first: null, second: null }, match: ["repoCompare"] },
    ],
  },
  {
    title: "Open source",
    items: [
      { label: "Programs", icon: BookOpenCheck, to: { name: "programs", id: null, org: null }, match: ["programs"] },
      { label: "My contributions", icon: Award, to: { name: "contributions", username: null }, match: ["contributions"] },
    ],
  },
];

/** Section and page names for the top bar breadcrumb. */
function crumbs(route: Route): string[] {
  for (const group of NAV) {
    const item = group.items.find((i) => i.match.includes(route.name));
    if (item) return group.title ? [group.title, item.label] : [item.label];
  }
  return ["Not found"];
}

function Sidebar({ route, onNavigate, onSettings }: { route: Route; onNavigate: () => void; onSettings: () => void }) {
  return (
    <div className="sidebar__inner">
      <a href="/" className="sidebar__brand" onClick={onNavClick({ name: "landing" }, onNavigate)}>
        <BrandMark />
        <span>
          GitHub <strong>Analyzer</strong>
        </span>
      </a>

      <nav className="sidebar__nav" aria-label="Main">
        {NAV.map((group) => (
          <div key={group.title ?? "top"} className="sidebar__group">
            {group.title && <span className="sidebar__title">{group.title}</span>}
            {group.items.map((item) => {
              const active = item.match.includes(route.name);
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={buildPath(item.to)}
                  className={`sidebar__link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavClick(item.to, onNavigate)}
                >
                  <Icon size={16} strokeWidth={1.8} aria-hidden />
                  {item.label}
                </a>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar__footer">
        <UserMenu onSettings={onSettings} onNavigate={onNavigate} />
        <div className="sidebar__usage">
          <span>API requests</span>
          <RateLimitIndicator onClick={onSettings} />
        </div>
        <div className="sidebar__tools">
          <button type="button" className="icon-button" onClick={onSettings} aria-label="Settings" title="Settings">
            <Settings size={16} strokeWidth={1.8} aria-hidden />
          </button>
          <ThemeToggle />
          <a className="icon-button" href="https://github.com/Sandipxg/Github_analyzer" target="_blank" rel="noopener noreferrer" aria-label="Star on GitHub" title="Star on GitHub">
            <Star size={16} strokeWidth={1.8} aria-hidden />
          </a>
        </div>
      </div>
    </div>
  );
}

export default function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const trail = crumbs(route);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className={`shell${drawerOpen ? " shell--drawer" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar" data-pdf-hide aria-label="Sidebar">
        <Sidebar route={route} onNavigate={() => setDrawerOpen(false)} onSettings={() => setSettingsOpen(true)} />
      </aside>
      {drawerOpen && <button type="button" className="shell__scrim" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />}

      <div className="shell__main">
        <header className="topbar" data-pdf-hide>
          <button
            type="button"
            className="icon-button topbar__menu"
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
          >
            {drawerOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
          </button>
          <a href="/app" className="topbar__brand" onClick={onNavClick({ name: "home" })} aria-label="Home">
            <BrandMark />
          </a>
          <ol className="topbar__crumbs" aria-label="Breadcrumb">
            {trail.map((c, i) => (
              <li key={c} aria-current={i === trail.length - 1 ? "page" : undefined}>
                {c}
              </li>
            ))}
          </ol>
          <div className="topbar__actions">
            <a className="btn btn--sm btn--ghost" href="https://github.com/Sandipxg/Github_analyzer" target="_blank" rel="noopener noreferrer">
              <Star size={14} aria-hidden /> Star on GitHub
            </a>
          </div>
        </header>
        <main id="main">{children}</main>
      </div>
      {settingsOpen && <SettingsDialog open onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

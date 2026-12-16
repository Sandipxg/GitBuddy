import { useEffect, useState, type ReactNode } from "react";
import {
  Award,
  BookOpenCheck,
  GitCompareArrows,
  House,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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

/** Rail groups; a divider separates them. */
const NAV: { title: string; items: NavItem[] }[] = [
  { title: "Home", items: [{ label: "Home", icon: House, to: { name: "home" }, match: ["home"] }] },
  {
    title: "Profiles",
    items: [
      { label: "Analyze profile", icon: UserRoundSearch, to: { name: "analyze", username: null }, match: ["analyze"] },
      { label: "Compare profiles", icon: Scale, to: { name: "compare", first: null, second: null }, match: ["compare"] },
      { label: "My contributions", icon: Award, to: { name: "contributions", username: null }, match: ["contributions"] },
    ],
  },
  {
    title: "Open source",
    items: [
      { label: "Repo Buddy", icon: Sparkles, to: { name: "repo", owner: null, repo: null }, match: ["repo"] },
      { label: "Compare repos", icon: GitCompareArrows, to: { name: "repoCompare", first: null, second: null }, match: ["repoCompare"] },
      { label: "Programs", icon: BookOpenCheck, to: { name: "programs", id: null, org: null }, match: ["programs"] },
    ],
  },
];

/** Section and page names for the top bar breadcrumb. */
function crumbs(route: Route): string[] {
  for (const group of NAV) {
    const item = group.items.find((i) => i.match.includes(route.name));
    if (item) return group.title === item.label ? [item.label] : [group.title, item.label];
  }
  return ["Not found"];
}

const COLLAPSE_KEY = "gpa-sidebar-collapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

interface RailProps {
  route: Route;
  collapsed: boolean;
  onNavigate: () => void;
  onSettings: () => void;
  onToggleCollapsed: () => void;
}

function Rail({ route, collapsed, onNavigate, onSettings, onToggleCollapsed }: RailProps) {
  return (
    <div className="rail__inner">
      <nav className="rail__nav" aria-label="Main">
        {NAV.map((group) => (
          <div key={group.title} className="rail__group">
            {group.title !== group.items[0].label && <span className="rail__title">{group.title}</span>}
            {group.items.map((item) => {
              const active = item.match.includes(route.name);
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={buildPath(item.to)}
                  className={`rail__link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavClick(item.to, onNavigate)}
                >
                  <Icon size={19} strokeWidth={1.8} aria-hidden />
                  <span className="rail__label">{item.label}</span>
                </a>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="rail__footer">
        <a
          className="rail__link"
          href="https://github.com/Sandipxg/Github_analyzer"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Star size={19} strokeWidth={1.8} aria-hidden />
          <span className="rail__label">Star on GitHub</span>
        </a>
        <button type="button" className="rail__link" onClick={onSettings}>
          <Settings size={19} strokeWidth={1.8} aria-hidden />
          <span className="rail__label">Settings</span>
        </button>
        <button
          type="button"
          className="rail__link rail__collapse"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={19} strokeWidth={1.8} aria-hidden /> : <PanelLeftClose size={19} strokeWidth={1.8} aria-hidden />}
          <span className="rail__label">{collapsed ? "Expand" : "Collapse"}</span>
        </button>
      </div>
    </div>
  );
}

export default function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const trail = crumbs(route);

  const toggleCollapsed = () =>
    setCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* private mode: keep it for this visit only */
      }
      return next;
    });

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const openSettings = () => {
    setDrawerOpen(false);
    setSettingsOpen(true);
  };

  return (
    <div className={`shell${drawerOpen ? " shell--drawer" : ""}${collapsed ? " shell--collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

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
        <a href="/" className="topbar__brand" onClick={onNavClick({ name: "landing" })}>
          <BrandMark size={30} />
          <span>GitHub Analyzer</span>
        </a>
        <ol className="topbar__crumbs" aria-label="Breadcrumb">
          {trail.map((c, i) => (
            <li key={c} aria-current={i === trail.length - 1 ? "page" : undefined}>
              {c}
            </li>
          ))}
        </ol>
        <div className="topbar__actions">
          <RateLimitIndicator onClick={openSettings} showLabel />
          <ThemeToggle />
          <UserMenu onSettings={openSettings} />
        </div>
      </header>

      <aside className="rail" data-pdf-hide aria-label="Sidebar">
        <Rail
          route={route}
          collapsed={collapsed}
          onNavigate={() => setDrawerOpen(false)}
          onSettings={openSettings}
          onToggleCollapsed={toggleCollapsed}
        />
      </aside>
      {drawerOpen && <button type="button" className="shell__scrim" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />}

      <main id="main" className="shell__main">
        {children}
      </main>
      {settingsOpen && <SettingsDialog open onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

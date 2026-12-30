
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUp,
  Command,
  Search,
  Menu,
  Settings,
  Star,
  X,
} from "lucide-react";
import { buildPath, type Route } from "../lib/router";
import { onNavClick } from "../lib/navClick";
import BrandMark from "./BrandMark";
import CommandPalette from "./CommandPalette";
import { NAV } from "./navItems";
import OfflineBanner from "./OfflineBanner";
import RateLimitIndicator from "./RateLimitIndicator";
import SettingsDialog from "./SettingsDialog";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";

/** Section and page names for the top bar breadcrumb. */
function crumbs(route: Route): string[] {
  if (route.name === "card") return ["Shared card", `@${route.username}`];

  for (const group of NAV) {
    const item = group.items.find((i) => i.match.includes(route.name));
    if (item) return group.title === item.label ? [item.label] : [group.title, item.label];
  }

  return ["Not found"];
}

interface RailProps {
  route: Route;
  onNavigate: () => void;
  onSettings: () => void;
}

function Rail({ route, onNavigate, onSettings }: RailProps) {
  return (
    <div className="rail__inner">
      <nav className="rail__nav" aria-label="Main">
        {NAV.map((group) => (
          <div key={group.title} className="rail__group">
            {group.title !== group.items[0].label && (
              <span className="rail__title">{group.title}</span>
            )}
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
          href="https://github.com/Sandipxg/GitBuddy"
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
      </div>
    </div>
  );
}

const BACK_TO_TOP_THRESHOLD = 800;

export default function AppShell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const isMacPlatform =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform);

  const trail = crumbs(route);

  // Show the back-to-top button after scrolling past one screen.
  useEffect(() => {
    const onScroll = () =>
      setShowBackToTop(window.scrollY > BACK_TO_TOP_THRESHOLD);

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  // Close the drawer on Escape.
  useEffect(() => {
    if (!drawerOpen) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // Open the command palette with Ctrl+K / Cmd+K.
  // Ignore the shortcut when the user is typing in a form field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        settingsOpen ||
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== "k"
      ) {
        return;
      }

      const target = e.target instanceof Element ? e.target : null;

      if (
        !paletteOpen &&
        target?.closest("input, textarea, select, [contenteditable]")
      ) {
        return;
      }

      e.preventDefault();
      setPaletteOpen((v) => !v);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paletteOpen, settingsOpen]);

  const openSettings = () => {
    setDrawerOpen(false);
    setSettingsOpen(true);
  };

  return (
    <div className={`shell${drawerOpen ? " shell--drawer" : ""}`}>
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
          {drawerOpen ? (
            <X size={18} aria-hidden />
          ) : (
            <Menu size={18} aria-hidden />
          )}
        </button>

        <a
          href="/"
          className="topbar__brand"
          onClick={onNavClick({ name: "landing" })}
        >
          <BrandMark size={30} />
          <span>
            Git<strong>Buddy</strong>
          </span>
        </a>

        <ol className="topbar__crumbs" aria-label="Breadcrumb">
          {trail.map((c, i) => (
            <li
              key={c}
              aria-current={i === trail.length - 1 ? "page" : undefined}
            >
              {c}
            </li>
          ))}
        </ol>

        <div className="topbar__actions">
          <button
            type="button"
            className="icon-button cmd-palette-trigger"
            aria-label={
              paletteOpen ? "Close command palette" : "Open command palette"
            }
            aria-expanded={paletteOpen}
            aria-haspopup="dialog"
            aria-keyshortcuts="Control+k Meta+k"
            onClick={() => setPaletteOpen((open) => !open)}
          >
            <Search className="cmd-palette-trigger__search" size={17} aria-hidden />
            {isMacPlatform && (
              <Command className="cmd-palette-trigger__cmd" size={15} aria-hidden />
            )}
            <span className="cmd-palette-trigger__hint" aria-hidden>
              {isMacPlatform ? "K" : "Ctrl K"}
            </span>
          </button>

          <RateLimitIndicator onClick={openSettings} showLabel />
          <ThemeToggle />
          <UserMenu onSettings={openSettings} />
        </div>
      </header>

      <aside className="rail" data-pdf-hide aria-label="Sidebar">
        <Rail
          route={route}
          onNavigate={() => setDrawerOpen(false)}
          onSettings={openSettings}
        />
      </aside>

      {drawerOpen && (
        <button
          type="button"
          className="shell__scrim"
          aria-label="Close menu"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <main id="main" className="shell__main">
        {children}
      </main>

      <button
        type="button"
        className={`back-to-top${showBackToTop ? " is-visible" : ""}`}
        aria-label="Back to top"
        aria-hidden={!showBackToTop || drawerOpen}
        tabIndex={showBackToTop && !drawerOpen ? undefined : -1}
        data-pdf-hide
        onClick={scrollToTop}
      >
        <ArrowUp size={18} strokeWidth={2} aria-hidden />
      </button>

      {settingsOpen && (
        <SettingsDialog
          open
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {paletteOpen && (
        <CommandPalette onClose={() => setPaletteOpen(false)} />
      )}

      <OfflineBanner />
    </div>
  );
}

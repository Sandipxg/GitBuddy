import { useEffect, useState } from "react";
import { ArrowRight, Trophy } from "lucide-react";
import BrandMark from "./BrandMark";
import GithubIcon from "./GithubIcon";
import ThemeToggle from "./ThemeToggle";
import { TOOLS } from "./tools";
import { authClient, signInWithGithub } from "../lib/authClient";
import { onNavClick } from "../lib/navClick";
import { buildPath } from "../lib/router";

const REPO_URL = "https://github.com/Sandipxg/GitBuddy";
const YEAR = new Date().getFullYear();

/** Primary call to action: GitHub sign-in when signed out, the app when signed in. */
export function PrimaryCta({
  size = "lg",
  label,
  github = false,
  secondary = false,
}: {
  size?: "sm" | "lg";
  label?: string;
  github?: boolean;
  /** Plain white button, for a second action next to a primary one. */
  secondary?: boolean;
}) {
  const { data } = authClient.useSession();
  const signedIn = !!data?.user;
  const cls = `btn ${secondary ? "" : github ? "btn--github" : "btn--primary"} btn--${size}`;
  if (signedIn) {
    return (
      <a className={cls} href="/app" onClick={onNavClick({ name: "home" })}>
        <span className="lp-hide-xs">Open the app</span>
        <span className="lp-show-xs">Open app</span>
        <ArrowRight className="lp-hide-xs" size={size === "lg" ? 16 : 14} aria-hidden />
      </a>
    );
  }
  return (
    <button type="button" className={cls} onClick={() => void signInWithGithub("/app")}>
      <GithubIcon size={size === "lg" ? 17 : 14} /> {label ?? "Sign in with GitHub"}
    </button>
  );
}

const SECTIONS = [
  ["demo", "Demo"],
  ["features", "Features"],
  ["repo-buddy", "Repo Buddy"],
  ["how", "How it works"],
] as const;

/** GitHub link, theme toggle and Sign in / Open the app: top right of every public page. */
export function SiteActions() {
  return (
    <>
      <a className="icon-button lp-nav__gh" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Source on GitHub">
        <GithubIcon />
      </a>
      <ThemeToggle />
      <PrimaryCta size="sm" label="Sign in" />
    </>
  );
}

/** Top navbar of the public pages except the landing page, which shows only `SiteActions`. */
export function SiteNav({ current }: { current: "landing" | "leaderboard" | "docs" }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Section anchors scroll in place on the landing page and go back to it elsewhere.
  const prefix = current === "landing" ? "" : "/";

  return (
    <header className={`lp-nav${scrolled ? " is-scrolled" : ""}`}>
      <div className="lp-container lp-nav__inner">
        <a href="/" className="lp-brand" onClick={current === "landing" ? undefined : onNavClick({ name: "landing" })}>
          <BrandMark />
          <span>
            Git<strong>Buddy</strong>
          </span>
        </a>
        <nav className="lp-nav__links" aria-label="Sections">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`${prefix}#${id}`}>
              {label}
            </a>
          ))}
          <a
            href="/docs"
            className={current === "docs" ? "is-current" : undefined}
            aria-current={current === "docs" ? "page" : undefined}
            onClick={onNavClick({ name: "docs" })}
          >
            Docs
          </a>
          <a
            href="/leaderboard"
            className={`lp-nav__leaderboard${current === "leaderboard" ? " is-current" : ""}`}
            aria-current={current === "leaderboard" ? "page" : undefined}
            onClick={onNavClick({ name: "leaderboard" })}
          >
            <Trophy size={15} aria-hidden /> Leaderboard
          </a>
        </nav>
        <div className="lp-nav__actions">
          <a
            className={`icon-button lp-nav__lb-mobile${current === "leaderboard" ? " is-current" : ""}`}
            href="/leaderboard"
            aria-label="Leaderboard"
            aria-current={current === "leaderboard" ? "page" : undefined}
            onClick={onNavClick({ name: "leaderboard" })}
          >
            <Trophy size={16} aria-hidden />
          </a>
          <SiteActions />
        </div>
      </div>
    </header>
  );
}

/** Footer of the public pages. The landing page has no navbar, so there it also lists the page's sections. */
export function SiteFooter({ landing = false }: { landing?: boolean }) {
  return (
    <footer className="lp-footer">
      <div className="lp-container lp-footer__inner">
        <div className="lp-footer__brand">
          <a href="/" className="lp-brand">
            <BrandMark />
            <span>
              Git<strong>Buddy</strong>
            </span>
          </a>
          <p>Profile analytics and open-source discovery, built on the GitHub REST API.</p>
        </div>
        <div className="lp-footer__cols">
          {landing && (
            <div>
              <strong>This page</strong>
              {SECTIONS.map(([id, label]) => (
                <a key={id} href={`#${id}`}>
                  {label}
                </a>
              ))}
            </div>
          )}
          <div>
            <strong>Product</strong>
            {TOOLS.map((t) => (
              <a key={t.id} href={buildPath(t.to)} onClick={onNavClick(t.to)}>
                {t.title}
              </a>
            ))}
            <a href="/leaderboard" onClick={onNavClick({ name: "leaderboard" })}>
              Leaderboard
            </a>
          </div>
          <div>
            <strong>Project</strong>
            <a href="/docs" onClick={onNavClick({ name: "docs" })}>
              Docs: how ranking works
            </a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              Source code
            </a>
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noopener noreferrer">
              Report an issue
            </a>
            <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer">
              Contributing
            </a>
          </div>
        </div>
      </div>
      <div className="lp-container lp-footer__legal">
        <span>© {YEAR} GitBuddy · MIT licence</span>
        <span>Not affiliated with GitHub, Inc.</span>
      </div>
    </footer>
  );
}

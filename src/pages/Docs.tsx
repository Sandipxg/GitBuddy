import { useEffect } from "react";
import { Trophy } from "lucide-react";
import RankingGuide from "../components/leaderboard/RankingGuide";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { onNavClick } from "../lib/navClick";

/** Public docs: how the leaderboard ranks people (Pulse, leagues, titles, badges). */
export default function DocsPage() {
  useEffect(() => {
    const targetId = decodeURIComponent(window.location.hash.slice(1));

    if (!targetId) return;

    requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({
        block: "start",
      });
    });
  }, []);

  useDocumentTitle("Docs · How ranking works");

  return (
    <div className="lp lb-page docs-page">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <SiteNav current="docs" />

      <main id="main" className="lp-container lb docs">
        <RankingGuide />

        <p className="docs__cta">
          <a
            className="btn btn--primary btn--lg"
            href="/leaderboard"
            onClick={onNavClick({ name: "leaderboard" })}
          >
            <Trophy size={17} aria-hidden /> Check my rank
          </a>
        </p>
      </main>

      <SiteFooter />
    </div>
  );
}
import { Scale } from "lucide-react";
import EmptyState from "../components/EmptyState";
import { useEffect, useRef, useState } from "react";
import ComparisonSearch from "../components/ComparisonSearch";
import ComparisonMetrics from "../components/ComparisonMetrics";
import ExportComparisonButtons from "../components/ExportComparisonButtons";
import ExportPdfButton from "../components/ExportPdfButton";
import ShareButton from "../components/ShareButton";
import { RecentComparisons } from "../components/RecentSearches";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { absoluteUrl, navigate } from "../lib/router";
import { useRecents } from "../stores/recents";
import { safeFilenameSegment } from "../utils/exportPdf";

export default function ComparisonView({ first, second }: { first: string | null; second: string | null }) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const [exportReady, setExportReady] = useState(false);
  const addComparison = useRecents((s) => s.addComparison);
  const a = useGithubProfile(first);
  const b = useGithubProfile(second);
  const both = !!first && !!second;

  useDocumentTitle(both ? `${first} vs ${second}` : "Compare");

  const loginA = a.data?.user.login;
  const loginB = b.data?.user.login;
  useEffect(() => {
    if (loginA && loginB) addComparison(loginA, loginB);
  }, [loginA, loginB, addComparison]);

  return (
    <div className="dashboard comparison-view">
      <section className={`hero${both ? " hero--compact" : ""}`}>
        <span className="eyebrow">Compare profiles</span>
        <h1>Compare two developers</h1>
        <p>Put two developers side by side across ten metrics, scored the same way.</p>

        <ComparisonSearch
          key={`${first ?? ""}|${second ?? ""}`}
          initialFirst={first ?? ""}
          initialSecond={second ?? ""}
          onSearch={(u) => navigate({ name: "compare", first: u.first, second: u.second })}
        />
        {!both && <RecentComparisons />}

        {both && (
          <div className="hero-pdf-row hero-pdf-row--wide">
            <ShareButton url={absoluteUrl({ name: "compare", first, second })} title={`${first} vs ${second}`} />
            <ExportComparisonButtons first={a.data} second={b.data} />
            <ExportPdfButton
              targetRef={pdfRef}
              filename={`github-comparison-${safeFilenameSegment(first)}-vs-${safeFilenameSegment(second)}.pdf`}
              subtitle={`Comparison · ${first} vs ${second}`}
              variant="comparison"
              disabled={!exportReady}
            />
          </div>
        )}
      </section>

      {both ? (
        <section className="content">
          <div ref={pdfRef} className="pdf-capture-root pdf-capture-root--comparison">
            <div className="comparison-container">
              <ComparisonMetrics usernames={{ first, second }} onExportReady={setExportReady} />
            </div>
          </div>
        </section>
      ) : (
        <EmptyState
          icon={Scale}
          title="Two developers, one scoreboard"
          text="Enter two usernames to compare them metric by metric, with the same scoring for both."
          examples={[
            { label: "gaearon vs yyx990803", to: { name: "compare", first: "gaearon", second: "yyx990803" } },
            { label: "torvalds vs gvanrossum", to: { name: "compare", first: "torvalds", second: "gvanrossum" } },
            { label: "sindresorhus vs tj", to: { name: "compare", first: "sindresorhus", second: "tj" } },
          ]}
          points={["Ten metrics with winners", "Skill-shape radar", "Language overlap", "Shareable link and PDF"]}
        />
      )}
    </div>
  );
}

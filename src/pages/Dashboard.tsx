import { UserRoundSearch } from "lucide-react";
import EmptyState from "../components/EmptyState";
import { useEffect, useRef, useState } from "react";
import SearchBar from "../components/SearchBar";
import ProfileCard from "../components/ProfileCard";
import ExportPdfButton from "../components/ExportPdfButton";
import ShareButton from "../components/ShareButton";
import ExportDataButton from "../components/ExportDataButton";
import CopyMarkdownButton from "../components/CopyMarkdownButton";
import { profileMarkdown } from "../lib/profileMarkdown";
import { RecentProfiles } from "../components/RecentSearches";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { absoluteUrl, navigate, type AnalyzeTab } from "../lib/router";
import { useRecents } from "../stores/recents";
import { safeFilenameSegment } from "../utils/exportPdf";

export default function Dashboard({ username, tab }: { username: string | null; tab?: AnalyzeTab }) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const [exportReady, setExportReady] = useState(false);
  const { data } = useGithubProfile(username);
  const addProfile = useRecents((s) => s.addProfile);
  const activeTab: AnalyzeTab = tab ?? "overview";

  const user = data?.user;
  useDocumentTitle(user ? `${user.name || user.login} (@${user.login})` : username ? `@${username}` : "Analyze");

  useEffect(() => {
    if (user) addProfile({ login: user.login, avatarUrl: user.avatar_url, name: user.name });
  }, [user, addProfile]);

  const handleTabChange = (nextTab: AnalyzeTab) => {
    if (!username) return;
    navigate({ name: "analyze", username, tab: nextTab }, { replace: true, scroll: false });
  };

  return (
    <div className="dashboard">
      <section className={`hero${username ? " hero--compact" : ""}`}>
        <span className="eyebrow">Profile analyzer</span>
        <h1>Analyze a GitHub profile</h1>
        <p>Developer score, languages, activity and repository quality for any public account.</p>

        <SearchBar
          key={username ?? ""}
          initialValue={username ?? ""}
          autoFocus={!username}
          onSearch={(u) => navigate({ name: "analyze", username: u })}
        />
        <RecentProfiles exclude={username} />

        {username && (
          <div className="hero-pdf-row">
            {user && (
              <ShareButton
                url={absoluteUrl({ name: "analyze", username: user.login, tab: activeTab })}
                title={`${user.login} on GitBuddy`}
              />
            )}
            {data && <ExportDataButton profile={data} />}
            {data && <CopyMarkdownButton key={data.user.login} getMarkdown={() => profileMarkdown(data)} />}
            <button type="button" className="pdf-export-btn" onClick={() => navigate({ name: "contributions", username })}>
              Contributions →
            </button>
            <ExportPdfButton
              targetRef={pdfRef}
              filename={`${safeFilenameSegment(username)}-github-profile-analysis.pdf`}
              subtitle={`Analysis · ${username}`}
              disabled={!exportReady}
            />
          </div>
        )}
      </section>

      {username ? (
        <section className="content">
          <div ref={pdfRef} className="pdf-capture-root">
            <ProfileCard
              username={username}
              activeTab={activeTab}
              onTabChange={handleTabChange}
              onExportReady={setExportReady}
            />
          </div>
        </section>
      ) : (
        <EmptyState
          icon={UserRoundSearch}
          title="Look up any developer"
          text="Enter a GitHub username, @handle or profile link. Press / to jump to the search box."
          examples={["torvalds", "gaearon", "sindresorhus", "yyx990803"].map((u) => ({ label: u, to: { name: "analyze", username: u } }))}
          points={["Developer score and tier", "Languages and persona", "Activity timeline", "Repository health audit", "PDF, JSON and Markdown export"]}
        />
      )}
    </div>
  );
}

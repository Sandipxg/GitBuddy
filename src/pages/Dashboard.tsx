import { useEffect, useRef, useState } from "react";
import SearchBar from "../components/SearchBar";
import ProfileCard from "../components/ProfileCard";
import ExportPdfButton from "../components/ExportPdfButton";
import ShareButton from "../components/ShareButton";
import ExportDataButton from "../components/ExportDataButton";
import { RecentProfiles } from "../components/RecentSearches";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { absoluteUrl, navigate } from "../lib/router";
import { useRecents } from "../stores/recents";
import { safeFilenameSegment } from "../utils/exportPdf";

export default function Dashboard({ username }: { username: string | null }) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const [exportReady, setExportReady] = useState(false);
  const { data } = useGithubProfile(username);
  const addProfile = useRecents((s) => s.addProfile);

  const user = data?.user;
  useDocumentTitle(user ? `${user.name || user.login} (@${user.login})` : username ? `@${username}` : "Analyze");

  useEffect(() => {
    if (user) addProfile({ login: user.login, avatarUrl: user.avatar_url, name: user.name });
  }, [user, addProfile]);

  return (
    <div className="dashboard">
      <section className={`hero${username ? " hero--compact" : ""}`}>
        <h1>GitHub Profile Analyzer</h1>
        <p>Score, languages, activity and repository quality for any public GitHub profile.</p>

        <SearchBar
          key={username ?? ""}
          initialValue={username ?? ""}
          autoFocus={!username}
          onSearch={(u) => navigate({ name: "analyze", username: u })}
        />
        <RecentProfiles exclude={username} />

        {username && (
          <div className="hero-pdf-row">
            {user && <ShareButton url={absoluteUrl({ name: "analyze", username: user.login })} title={`${user.login} on GitHub Profile Analyzer`} />}
            {data && <ExportDataButton profile={data} />}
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

      {username && (
        <section className="content">
          <div ref={pdfRef} className="pdf-capture-root">
            <ProfileCard username={username} onExportReady={setExportReady} />
          </div>
        </section>
      )}
    </div>
  );
}

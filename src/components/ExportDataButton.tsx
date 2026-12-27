import { auditRepos, computeTotals, getPersona, getTier, languageStats, normalizedScore, scoreBreakdown } from "../lib/analytics";
import { achievements } from "../lib/insights";
import type { GitHubProfile } from "../lib/types";

/** Downloads the analysis as JSON (summary + repositories) for spreadsheets or scripts. */
export default function ExportDataButton({ profile }: { profile: GitHubProfile }) {
  const download = () => {
    const { user, repos } = profile;
    const breakdown = scoreBreakdown(user, repos);
    const data = {
      generatedAt: new Date().toISOString(),
      source: "https://api.github.com",
      user,
      summary: {
        score: breakdown.total,
        normalizedScore: normalizedScore(breakdown.total),
        scoreBreakdown: breakdown.parts,
        tier: getTier(breakdown.total).name,
        persona: getPersona(repos),
        totals: computeTotals(repos),
        audit: auditRepos(repos),
        languages: languageStats(repos),
        achievements: achievements(profile).map(({ title, detail }) => ({ title, detail })),
        reposTruncated: profile.reposTruncated,
      },
      repos,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${user.login}-github-analysis.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button type="button" className="pdf-export-btn pdf-export-btn--share" onClick={download} title="Download the raw analysis as JSON">
      <svg className="pdf-export-btn__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      <span className="pdf-export-btn__label">JSON</span>
    </button>
  );
}

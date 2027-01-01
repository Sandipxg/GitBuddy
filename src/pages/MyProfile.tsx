import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Loader2, Palette, RefreshCw, Trophy } from "lucide-react";
import CardCustomizer from "../components/leaderboard/CardCustomizer";
import {
  CARD_THEMES,
  CARD_THEME_LABELS,
  DEFAULT_CARD_PREFS,
  parseCardPrefs,
  type CardPrefs,
  type CardTheme,
} from "../server/cardPrefs";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import ShareButton from "../components/ShareButton";
import { RelativeTime } from "../components/RelativeTime";
import { BadgeShelf, LevelBar, Movement, PulseCard, AddToGitHubButton } from "../components/leaderboard/RankParts";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient } from "../lib/authClient";
import { formatNumber } from "../lib/format";
import { checkMyRank, fetchBoard, LEAGUE_LABELS, LeaderboardApiError, SITE_URL, type Board, type CheckResult } from "../lib/leaderboard";
import { onNavClick } from "../lib/navClick";

const cardUrl = (login: string, theme: CardTheme, bust = 0) =>
  `/api/card?user=${encodeURIComponent(login)}${theme !== "dark" ? `&theme=${theme}` : ""}${bust ? `&v=${bust}` : ""}`;

/** Draws the SVG card onto a canvas at 2× and downloads it as a PNG (for LinkedIn, X, slides). */
async function downloadPng(login: string, theme: CardTheme) {
  const svg = await (await fetch(cardUrl(login, theme, Date.now()))).text();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth * scale;
    canvas.height = img.naturalHeight * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    const png = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!png) throw new Error("no png");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(png);
    a.download = `gitbuddy-${login}-card.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Brand marks: X and LinkedIn (their official glyphs, drawn small). */
function XLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.9 1.2h3.7l-8 9.2 9.4 12.4h-7.4l-5.8-7.6-6.6 7.6H.5l8.6-9.8L0 1.2h7.6l5.2 6.9 6.1-6.9Zm-1.3 19.4h2L6.5 3.3H4.3l13.3 17.3Z" />
    </svg>
  );
}
function LinkedInLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

/** Your own place on the board: the shareable card, Pulse breakdown, level and every badge. */
export default function MyProfile() {
  useDocumentTitle("My Profile");
  const qc = useQueryClient();
  const { data: session } = authClient.useSession();
  const login = ((session?.user as { login?: string | null } | undefined)?.login ?? "").toLowerCase() || null;
  const [themeChoice, setTheme] = useState<CardTheme | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [bust, setBust] = useState(0);
  const [saving, setSaving] = useState<"idle" | "busy" | "done" | "failed">("idle");

  const board = useQuery({
    queryKey: ["leaderboard", "me", login],
    queryFn: async ({ signal, queryKey }) => {
      const next = await fetchBoard(1, login, signal);
      // The server sends no history when it fails to load: keep the one already on screen.
      return { ...next, awards: next.awards ?? qc.getQueryData<Board>(queryKey)?.awards };
    },
    enabled: !!login,
    meta: { persist: false },
    retry: (n, e) => !(e instanceof LeaderboardApiError && e.status === 503) && n < 2,
  });

  const prefsQuery = useQuery({
    queryKey: ["card-prefs", login],
    queryFn: async ({ signal }) => parseCardPrefs(await (await fetch(`/api/card?user=${encodeURIComponent(login!)}&format=prefs`, { signal })).json()),
    enabled: !!login,
    meta: { persist: false },
  });
  const prefs: CardPrefs = prefsQuery.data ?? DEFAULT_CARD_PREFS;
  // The card's own theme until you switch it here.
  const theme: CardTheme = themeChoice ?? prefs.theme;

  const check = useMutation({
    mutationFn: () => checkMyRank(login!),
    onSuccess: (r) => {
      setResult(r);
      setBust(Date.now());
      void qc.invalidateQueries({ queryKey: ["leaderboard"] });
    },
  });

  const entry = result?.entry ?? board.data?.me ?? null;
  // Shared links open the card page, whose link preview is the card itself (middleware.ts).
  const shareUrl = entry ? `${SITE_URL}/card/${encodeURIComponent(entry.displayLogin)}` : SITE_URL;
  const total = result?.total ?? board.data?.total ?? 0;
  const checkError = check.error instanceof LeaderboardApiError ? check.error.message : check.error ? "Something went wrong. Please try again." : null;

  const header = (
    <section className="hero hero--compact me-hero">
      <span className="eyebrow">My profile</span>
      <h1>{entry ? entry.name || `@${entry.displayLogin}` : "Your card and badges"}</h1>
      <p>Your GitBuddy card, Pulse and badges from the last 12 months. Share the card anywhere, or put it in your GitHub README.</p>
    </section>
  );

  if (!login) {
    return (
      <div className="dashboard me-page">
        {header}
        <section className="content">
          <p className="empty-panel-message">Sign out and sign in again to load your profile. Your session is from before GitBuddy stored your GitHub login.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard me-page">
      {header}
      <section className="content">
        {board.isPending ? (
          <div className="me-grid">
            <Skeleton height="22rem" style={{ borderRadius: "var(--radius-xl)" }} />
            <Skeleton height="22rem" style={{ borderRadius: "var(--radius-xl)" }} />
          </div>
        ) : board.isError && !entry ? (
          <ErrorState error={board.error} onRetry={() => void board.refetch()} />
        ) : !entry ? (
          <div className="card me-empty">
            <Trophy size={28} aria-hidden />
            <h2>You're not on the board yet</h2>
            <p>Check your rank once: GitBuddy scores your last 12 months of GitHub activity, gives you a league, a title and badges, and makes your card.</p>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => check.mutate()} disabled={check.isPending}>
              {check.isPending ? <Loader2 className="spin" size={17} aria-hidden /> : <Trophy size={17} aria-hidden />}
              {check.isPending ? "Scoring your activity…" : "Check my rank"}
            </button>
            {checkError && <p className="lb-error" role="alert">{checkError}</p>}
          </div>
        ) : (
          <>
            <div className="me-grid">
              <section className="card me-cardpanel" aria-labelledby="me-card-title">
                <div className="me-cardpanel__head">
                  <h2 id="me-card-title">Your card</h2>
                  <button type="button" className="btn btn--sm me-customize" onClick={() => setCustomizing(true)}>
                    <Palette size={15} aria-hidden /> Customize
                  </button>
                  <div className="lb-embed__theme" role="group" aria-label="Card theme">
                    {CARD_THEMES.map((t) => (
                      <button key={t} type="button" className={theme === t ? "is-on" : ""} aria-pressed={theme === t} onClick={() => setTheme(t)}>
                        {CARD_THEME_LABELS[t]}
                      </button>
                    ))}
                  </div>
                </div>
                <img className="me-card" src={cardUrl(entry.displayLogin, theme, bust)} alt={`GitBuddy card for @${entry.displayLogin}: number ${entry.rank}, Pulse ${entry.score.toFixed(1)}, ${LEAGUE_LABELS[entry.league]} league`} width={480} />
                <div className="me-actions">
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={saving === "busy"}
                    onClick={() => {
                      setSaving("busy");
                      downloadPng(entry.displayLogin, theme).then(
                        () => setSaving("done"),
                        () => setSaving("failed"),
                      );
                    }}
                  >
                    {saving === "busy" ? <Loader2 className="spin" size={16} aria-hidden /> : saving === "done" ? <Check size={16} aria-hidden /> : <Download size={16} aria-hidden />}
                    {saving === "done" ? "Saved" : "Download PNG"}
                  </button>
                  <ShareButton url={shareUrl} title={`My GitBuddy card: #${entry.rank} with a Pulse of ${entry.score.toFixed(1)}`} />
                  <a
                    className="pdf-export-btn me-social me-social--x"
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`I'm #${entry.rank} on the GitBuddy leaderboard with a Pulse of ${entry.score.toFixed(1)} (${LEAGUE_LABELS[entry.league]} league). Where do you rank?`)}&url=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <XLogo /> Post on X
                  </a>
                  <a className="pdf-export-btn me-social me-social--in" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noopener noreferrer">
                    <LinkedInLogo /> Share on LinkedIn
                  </a>
                  <AddToGitHubButton login={entry.displayLogin} theme={theme} />
                </div>
                {saving === "failed" && <p className="lb-error">Couldn't make the PNG in this browser. Right-click the card and save the image instead.</p>}
                {customizing && (
                  <CardCustomizer
                    open
                    onClose={() => setCustomizing(false)}
                    entry={entry}
                    total={total}
                    initial={prefs}
                    onSaved={(p) => {
                      qc.setQueryData(["card-prefs", login], p);
                      setTheme(null);
                      setBust(Date.now());
                    }}
                  />
                )}
              </section>

              <section className="card me-stats" aria-label="Your Pulse and level">
                <div className="me-rank">
                  <div>
                    <strong>#{formatNumber(entry.rank)}</strong>
                    <span>of {formatNumber(total)} on the board</span>
                    <span>Updated <RelativeTime date={entry.lastCheckedAt} /></span>
                  </div>
                  <button type="button" className="btn" onClick={() => check.mutate()} disabled={check.isPending} title="Re-score your last 12 months (3 checks a day)">
                    {check.isPending ? <Loader2 className="spin" size={16} aria-hidden /> : <RefreshCw size={16} aria-hidden />}
                    {check.isPending ? "Checking…" : "Check again"}
                  </button>
                </div>
                {result && <Movement result={result} />}
                {checkError && <p className="lb-error" role="alert">{checkError}</p>}
                <PulseCard entry={entry} />
                <LevelBar entry={entry} />
                <a className="lb-guide-link" href="/leaderboard" onClick={onNavClick({ name: "leaderboard" })}>
                  <Trophy size={14} aria-hidden /> See the full leaderboard
                </a>
              </section>
            </div>

            <section className="card me-badges" aria-label="Your badges">
              <BadgeShelf entry={entry} awards={result?.awards ?? board.data?.awards} />
              <a className="lb-guide-link" href="/docs" onClick={onNavClick({ name: "docs" })}>
                How badges and tiers work
              </a>
            </section>
          </>
        )}
      </section>
    </div>
  );
}

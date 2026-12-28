import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Image as ImageIcon, Loader2, RefreshCw, Trophy } from "lucide-react";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import ShareButton from "../components/ShareButton";
import { BadgeGrid, LevelBar, Movement, PulseCard, ReadmeEmbed } from "../components/leaderboard/RankParts";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient } from "../lib/authClient";
import { formatNumber } from "../lib/format";
import { checkMyRank, fetchBoard, LEAGUE_LABELS, LeaderboardApiError, SITE_URL, type CheckResult } from "../lib/leaderboard";
import { onNavClick } from "../lib/navClick";

type Theme = "dark" | "light";

const cardUrl = (login: string, theme: Theme, bust = 0) =>
  `/api/card?user=${encodeURIComponent(login)}${theme === "light" ? "&theme=light" : ""}${bust ? `&v=${bust}` : ""}`;

/** Draws the SVG card onto a canvas at 2× and downloads it as a PNG (for LinkedIn, X, slides). */
async function downloadPng(login: string, theme: Theme) {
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

/** Your own place on the board: the shareable card, Pulse breakdown, level and every badge. */
export default function MyProfile() {
  useDocumentTitle("My Profile");
  const qc = useQueryClient();
  const { data: session } = authClient.useSession();
  const login = ((session?.user as { login?: string | null } | undefined)?.login ?? "").toLowerCase() || null;
  const [theme, setTheme] = useState<Theme>("dark");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [bust, setBust] = useState(0);
  const [saving, setSaving] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const [imgCopied, setImgCopied] = useState(false);

  const board = useQuery({
    queryKey: ["leaderboard", "me", login],
    queryFn: ({ signal }) => fetchBoard(1, login, signal),
    enabled: !!login,
    meta: { persist: false },
    retry: (n, e) => !(e instanceof LeaderboardApiError && e.status === 503) && n < 2,
  });

  const check = useMutation({
    mutationFn: () => checkMyRank(login!),
    onSuccess: (r) => {
      setResult(r);
      setBust(Date.now());
      void qc.invalidateQueries({ queryKey: ["leaderboard"] });
    },
  });

  const entry = result?.entry ?? board.data?.me ?? null;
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
                  <div className="lb-embed__theme" role="group" aria-label="Card theme">
                    {(["dark", "light"] as const).map((t) => (
                      <button key={t} type="button" className={theme === t ? "is-on" : ""} aria-pressed={theme === t} onClick={() => setTheme(t)}>
                        {t === "dark" ? "Dark" : "Light"}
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
                  <ShareButton url={`${SITE_URL}/leaderboard`} title={`I'm #${entry.rank} on GitBuddy with a Pulse of ${entry.score.toFixed(1)}`} />
                  <button
                    type="button"
                    className="pdf-export-btn"
                    onClick={() => {
                      void navigator.clipboard?.writeText(`${SITE_URL}${cardUrl(entry.displayLogin, theme)}`).then(() => {
                        setImgCopied(true);
                        setTimeout(() => setImgCopied(false), 2000);
                      });
                    }}
                  >
                    {imgCopied ? <Check size={16} aria-hidden /> : <ImageIcon size={16} aria-hidden />}
                    {imgCopied ? "Image link copied" : "Copy image link"}
                  </button>
                  <a
                    className="pdf-export-btn"
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`I'm #${entry.rank} on the GitBuddy leaderboard with a Pulse of ${entry.score.toFixed(1)} (${LEAGUE_LABELS[entry.league]} league). Where do you rank?`)}&url=${encodeURIComponent(`${SITE_URL}/leaderboard`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Post on X
                  </a>
                  <a className="pdf-export-btn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${SITE_URL}/leaderboard`)}`} target="_blank" rel="noopener noreferrer">
                    Share on LinkedIn
                  </a>
                </div>
                {saving === "failed" && <p className="lb-error">Couldn't make the PNG in this browser. Right-click the card and save the image instead.</p>}
                <ReadmeEmbed login={entry.displayLogin} />
              </section>

              <section className="card me-stats" aria-label="Your Pulse and level">
                <div className="me-rank">
                  <div>
                    <strong>#{formatNumber(entry.rank)}</strong>
                    <span>of {formatNumber(total)} on the board</span>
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
              <BadgeGrid entry={entry} size={56} className="lb-bgrid--wide" />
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

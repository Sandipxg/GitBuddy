import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Award, Check, Copy, ExternalLink, Flame, Loader2, Lock, Medal, Radio, ShieldCheck, Trophy } from "lucide-react";
import GithubIcon from "../components/GithubIcon";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient, signInWithGithub } from "../lib/authClient";
import { formatNumber, formatRelative } from "../lib/format";
import {
  CHECK_AFTER_SIGN_IN,
  checkMyRank,
  fetchBoard,
  LeaderboardApiError,
  BADGE_RULES,
  LEAGUE_COLORS,
  LEAGUE_LABELS,
  readmeSnippet,
  type CheckResult,
  type RankedEntry,
} from "../lib/leaderboard";

const LIMIT = 50;

function avatar(url: string, size = 80): string {
  return url + (url.includes("?") ? "&" : "?") + `s=${size}`;
}

function RankBadge({ rank }: { rank: number }) {
  if (rank <= 3) {
    return (
      <span className={`lb-rank lb-rank--${rank}`} aria-label={`Rank ${rank}`}>
        <Medal size={18} aria-hidden />
        {rank}
      </span>
    );
  }
  return <span className="lb-rank">{rank}</span>;
}

function Row({ entry, me }: { entry: RankedEntry; me: boolean }) {
  return (
    <li>
      <a
        className={`lb-row${me ? " is-me" : ""}`}
        href={`https://github.com/${encodeURIComponent(entry.displayLogin)}`}
        target="_blank"
        rel="noopener noreferrer"
        title={`Open @${entry.displayLogin} on GitHub`}
      >
        <RankBadge rank={entry.rank} />
        <img className="lb-avatar" src={avatar(entry.avatarUrl)} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" />
        <span className="lb-who">
          <strong>{entry.name || entry.displayLogin}</strong>
          <span>
            @{entry.displayLogin}
            <span className="lb-meta">Lv {entry.level}</span>
            {entry.currentStreak > 0 && (
              <span className="lb-meta" title={`${entry.currentStreak}-day streak`}>
                <Flame size={12} aria-hidden />
                {entry.currentStreak}
              </span>
            )}
            {entry.badges.length > 0 && (
              <span className="lb-meta" title={entry.badges.map((b) => b.label).join(", ")}>
                <Award size={12} aria-hidden />
                {entry.badges.length}
              </span>
            )}
            {me && <em className="lb-you">You</em>}
          </span>
        </span>
        <span className="lb-tier" style={{ color: LEAGUE_COLORS[entry.league] }}>
          {LEAGUE_LABELS[entry.league]}
        </span>
        <span className="lb-score" title="Pulse, out of 100">
          {entry.score.toFixed(1)}
          <small>pulse</small>
        </span>
        <ExternalLink className="lb-out" size={15} aria-hidden />
      </a>
    </li>
  );
}

function Movement({ result }: { result: CheckResult }) {
  const moved = result.previousRank === null ? null : result.previousRank - result.entry.rank;
  return (
    <p className="lb-me__status" role="status">
      {result.previousRank === null ? "You're on the board!" : "Rank updated"}
      {moved !== null && moved !== 0 && (
        <span className={moved > 0 ? "lb-up" : "lb-down"}>
          {moved > 0 ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />}
          {Math.abs(moved)} {Math.abs(moved) === 1 ? "place" : "places"}
        </span>
      )}
      <span className="lb-me__left">
        {result.checksLeft} {result.checksLeft === 1 ? "check" : "checks"} left today
      </span>
    </p>
  );
}

function ReadmeEmbed({ login }: { login: string }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [copied, setCopied] = useState(false);
  const snippet = readmeSnippet(login, theme);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the text stays selectable */
    }
  };
  return (
    <div className="lb-embed">
      <div className="lb-embed__head">
        <h3>Add it to your GitHub README</h3>
        <div className="lb-embed__theme" role="group" aria-label="Card theme">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} type="button" className={theme === t ? "is-on" : ""} aria-pressed={theme === t} onClick={() => setTheme(t)}>
              {t === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </div>
      <img
        className="lb-embed__preview"
        src={`/api/card?user=${encodeURIComponent(login)}${theme === "light" ? "&theme=light" : ""}`}
        alt={`GitBuddy rank card for @${login}`}
        width={480}
        loading="lazy"
      />
      <div className="lb-embed__code">
        <code>{snippet}</code>
        <button type="button" className="btn btn--sm" onClick={() => void copy()}>
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="lb-embed__hint">Paste it into your profile README (the repo named after your username). It updates every time you check your rank.</p>
    </div>
  );
}

function MyCard({ entry, total, result }: { entry: RankedEntry | null; total: number; result: CheckResult | null }) {
  const earned = new Set(entry?.badges.map((b) => b.id));
  return (
    <aside className="lb-me" aria-label="Your rank card">
      {entry ? (
        <>
          {result && <Movement result={result} />}
          <div className="lb-me__head">
            <img src={avatar(entry.avatarUrl, 128)} alt="" width={56} height={56} referrerPolicy="no-referrer" />
            <div>
              <strong>{entry.name || entry.displayLogin}</strong>
              <span>
                @{entry.displayLogin} · Level {entry.level}
              </span>
            </div>
            <div className="lb-me__rank">
              <strong>#{formatNumber(entry.rank)}</strong>
              <span>of {formatNumber(total)}</span>
            </div>
          </div>
          <div className="lb-me__pulse">
            <div>
              <span>Pulse</span>
              <strong>
                {entry.score.toFixed(1)}
                <small> / 100</small>
              </strong>
            </div>
            <span className="lb-tier" style={{ color: LEAGUE_COLORS[entry.league] }}>
              {LEAGUE_LABELS[entry.league]} league
            </span>
          </div>
          <dl className="lb-me__stats">
            {(
              [
                ["Pull requests", entry.prs],
                ["Commits", entry.commits],
                ["Reviews", entry.reviews],
                ["Repositories", entry.repos],
                ["Active weeks", entry.activeWeeks],
                ["Best streak", entry.longestStreak],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{formatNumber(value)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <div className="lb-me__empty">
          <Trophy size={22} aria-hidden />
          <strong>Your card appears here</strong>
          <span>Check your rank to see your Pulse, league, level and badges, and get a card for your GitHub README.</span>
        </div>
      )}

      <div className="lb-badges">
        <h3>
          Badges <span>{entry ? `${earned.size} of ${BADGE_RULES.length}` : `${BADGE_RULES.length} to earn`}</span>
        </h3>
        <ul>
          {BADGE_RULES.map((b) => {
            const has = earned.has(b.id);
            return (
              <li key={b.id} className={has ? "is-earned" : ""} title={b.description}>
                {has ? <Award size={15} aria-hidden /> : <Lock size={13} aria-hidden />}
                <span>
                  <strong>{b.label}</strong>
                  <small>{b.description}</small>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {entry && <ReadmeEmbed login={entry.displayLogin} />}
    </aside>
  );
}

export default function LeaderboardPage() {
  useDocumentTitle("Leaderboard");
  const qc = useQueryClient();
  const { data: session, error: sessionError } = authClient.useSession();
  const login = (session?.user as { login?: string } | undefined)?.login ?? null;
  const [result, setResult] = useState<CheckResult | null>(null);
  const [username, setUsername] = useState("");
  const [localError, setLocalError] = useState<LeaderboardApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  // Signed-in users see their own username in the field.
  const [prefilled, setPrefilled] = useState<string | null>(null);
  if (login && prefilled !== login) {
    setPrefilled(login);
    if (!username) setUsername(login);
  }

  const meLogin = login?.toLowerCase() ?? null;
  const board = useQuery({
    queryKey: ["leaderboard", LIMIT, meLogin],
    queryFn: ({ signal }) => fetchBoard(LIMIT, meLogin, signal),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    meta: { persist: false },
    retry: (n, e) => !(e instanceof LeaderboardApiError && e.status === 503) && n < 2,
  });

  const check = useMutation({
    mutationFn: (devUsername?: string) => checkMyRank(devUsername),
    onSuccess: (r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: ["leaderboard"] });
      // On narrow screens the card is below the fold: bring it into view.
      requestAnimationFrame(() => cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    },
  });

  // Back from GitHub sign-in: run the check the user asked for, once.
  const autoRan = useRef(false);
  useEffect(() => {
    if (!login || autoRan.current) return;
    const typed = sessionStorage.getItem(CHECK_AFTER_SIGN_IN);
    if (typed === null) return;
    autoRan.current = true;
    sessionStorage.removeItem(CHECK_AFTER_SIGN_IN);
    const mismatch = !!typed && typed.toLowerCase() !== login.toLowerCase();
    check.mutate(undefined, {
      onSettled: () => {
        if (mismatch) setNotice(`You signed in as @${login}, so we checked @${login}'s rank. You can only check your own.`);
      },
    });
  }, [login, check]);

  const me = result?.entry.login ?? login?.toLowerCase() ?? null;
  const top = board.data?.top ?? [];
  const meInTop = !!me && top.some((e) => e.login === me);
  // Freshest first: the board (refreshes every 20 s), then the last check.
  const myEntry = (me && top.find((e) => e.login === me)) || board.data?.me || result?.entry || null;
  const notConfigured = board.error instanceof LeaderboardApiError && board.error.status === 503;
  const err =
    localError ??
    (check.error instanceof LeaderboardApiError
      ? check.error
      : check.error
        ? new LeaderboardApiError(0, "unknown", "Something went wrong. Please try again.")
        : null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setNotice(null);
    check.reset();
    const typed = username.trim().replace(/^@/, "");
    if (!typed) {
      setLocalError(new LeaderboardApiError(0, "empty", "Enter your GitHub username."));
      return;
    }
    if (login) {
      if (typed.toLowerCase() !== login.toLowerCase()) {
        setLocalError(new LeaderboardApiError(0, "not_you", `You're signed in as @${login}. You can only check your own rank.`));
        return;
      }
      check.mutate(undefined);
      return;
    }
    if (import.meta.env.DEV && sessionError) {
      // Local development without GitHub sign-in configured: rank any username.
      check.mutate(typed);
      return;
    }
    // Not signed in: sign in with GitHub, then come back and run the check.
    void startSignIn(typed);
  };

  const startSignIn = async (typed: string) => {
    setRedirecting(true);
    try {
      sessionStorage.setItem(CHECK_AFTER_SIGN_IN, typed);
    } catch {
      /* storage blocked: the user presses Check rank again after signing in */
    }
    let message: string | null = null;
    try {
      const { error } = await signInWithGithub("/leaderboard");
      if (error) message = error.message || "Couldn't start GitHub sign-in.";
    } catch {
      message = "Couldn't reach GitBuddy's sign-in.";
    }
    if (message) {
      setRedirecting(false);
      setLocalError(new LeaderboardApiError(0, "sign_in_failed", `${message.replace(/[.!]?$/, ".")} Please try again.`));
    }
    // On success the browser is already on its way to GitHub.
  };

  return (
    <div className="lp lb-page">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteNav current="leaderboard" />

      <main id="main" className="lp-container lb">
        <header className="lb-head">
          <span className="eyebrow">
            <Trophy size={14} aria-hidden /> Live leaderboard
          </span>
          <h1>Where do you rank?</h1>
          <p>
            Enter your GitHub username and GitBuddy scores the last 12 months of your contributions, then puts you on the board with a
            league, a level and badges. Check again any time to update your rank.
          </p>
        </header>

        <section className="lb-check" aria-label="Check your rank">
          <form className="lb-form" onSubmit={submit} noValidate>
            <label htmlFor="lb-username" className="sr-only">
              GitHub username
            </label>
            <div className="lb-form__field">
              <GithubIcon size={18} aria-hidden />
              <input
                id="lb-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your GitHub username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={39}
              />
            </div>
            <button type="submit" className="btn btn--primary btn--lg" disabled={check.isPending || redirecting}>
              {check.isPending || redirecting ? <Loader2 className="spin" size={17} aria-hidden /> : <Trophy size={17} aria-hidden />}
              {redirecting ? "Opening GitHub…" : check.isPending ? "Scoring your activity…" : "Check rank"}
            </button>
          </form>

          {result && !check.isPending && (
            <p className="lb-success" role="status">
              <Trophy size={15} aria-hidden />
              You're <strong>#{formatNumber(result.entry.rank)}</strong> of {formatNumber(result.total)} with a Pulse of{" "}
              <strong>{result.entry.score.toFixed(1)}</strong>.
              <button type="button" className="lb-link" onClick={() => cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                See your card and badges
              </button>
            </p>
          )}
          {notice && <p className="lb-notice">{notice}</p>}
          {err && (
            <p className="lb-error" role="alert">
              {err.message}
              {err.code === "sign_in_required" && (
                <button type="button" className="btn btn--sm" onClick={() => void startSignIn(login ?? username.trim())}>
                  Sign in
                </button>
              )}
            </p>
          )}
          <p className="lb-rules">
            <ShieldCheck size={14} aria-hidden /> You'll sign in with GitHub to confirm it's you (read-only). 3 checks per account per day. Too many checks from one network blocks it for 24 hours.
          </p>
        </section>

        <div className="lb-layout">
        <section className="lb-board" aria-labelledby="lb-board-title">
          <div className="lb-board__head">
            <h2 id="lb-board-title">Top {LIMIT}</h2>
            <span className="lb-live">
              <Radio size={14} aria-hidden /> Live
              {board.data && <> · {formatNumber(board.data.total)} developers</>}
              {board.dataUpdatedAt > 0 && <> · updated {formatRelative(new Date(board.dataUpdatedAt).toISOString())}</>}
            </span>
          </div>

          {board.isPending ? (
            <ol className="lb-list" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i}>
                  <span className="lb-skel lb-skel--row" />
                </li>
              ))}
            </ol>
          ) : notConfigured ? (
            <p className="lb-empty">The leaderboard isn't set up on this deployment yet.</p>
          ) : board.isError ? (
            <p className="lb-empty">Couldn't load the leaderboard. It'll retry in a few seconds.</p>
          ) : top.length === 0 ? (
            <p className="lb-empty">No one is on the board yet. Check your rank and be the first.</p>
          ) : (
            <ol className="lb-list">
              {top.map((e) => (
                <Row key={e.login} entry={e} me={e.login === me} />
              ))}
              {myEntry && !meInTop && (
                <>
                  <li className="lb-gap" aria-hidden>
                    ···
                  </li>
                  <Row entry={myEntry} me />
                </>
              )}
            </ol>
          )}
        </section>
        <div ref={cardRef} className="lb-me-wrap">
          <MyCard entry={myEntry} total={board.data?.total ?? result?.total ?? 0} result={result} />
        </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Award, Check, Copy, ExternalLink, Flame, Loader2, Lock, Medal, Radio, RefreshCw, Trophy } from "lucide-react";
import GithubIcon from "../components/GithubIcon";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient, signInWithGithub } from "../lib/authClient";
import { formatNumber, formatRelative } from "../lib/format";
import {
  CHECK_AFTER_SIGN_IN,
  checkMyRank,
  fetchBoard,
  isPeriod,
  LeaderboardApiError,
  BADGE_RULES,
  LEAGUE_COLORS,
  LEAGUE_LABELS,
  PERIODS,
  readmeSnippet,
  type CheckResult,
  type Period,
  type RankedEntry,
} from "../lib/leaderboard";

const LIMIT = 50;

const PERIOD_META: Record<
  Period,
  { label: string; short: string; emptyBoard: string; emptyCardTitle: string; emptyCardBody: string; rankBoard: string }
> = {
  week: {
    label: "Week",
    short: "7d",
    emptyBoard: "No one has checked in for the last 7 days yet. Check your rank to start this week's board.",
    emptyCardTitle: "Not on this week's board yet",
    emptyCardBody: "Refresh your rank to include your last 7 days of GitHub activity.",
    rankBoard: "this week's board",
  },
  month: {
    label: "Month",
    short: "30d",
    emptyBoard: "No one has checked in for the last 30 days yet. Check your rank to start this month's board.",
    emptyCardTitle: "Not on this month's board yet",
    emptyCardBody: "Refresh your rank to include your last 30 days of GitHub activity.",
    rankBoard: "this month's board",
  },
  year: {
    label: "Year",
    short: "12m",
    emptyBoard: "No one is on the board yet. Check your rank and be the first.",
    emptyCardTitle: "Your card appears here",
    emptyCardBody: "Check your rank to see your Pulse, league, badges and README card.",
    rankBoard: "the GitBuddy board",
  },
};

function readInitialPeriod(): Period {
  if (typeof window === "undefined") return "year";
  const raw = new URLSearchParams(window.location.search).get("period")?.trim().toLowerCase() ?? "";
  return isPeriod(raw) ? raw : "year";
}

function PeriodTabs({ period, onChange }: { period: Period; onChange: (next: Period) => void }) {
  const refs = useRef<Record<Period, HTMLButtonElement | null>>({ week: null, month: null, year: null });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = PERIODS.indexOf(period);
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % PERIODS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + PERIODS.length) % PERIODS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = PERIODS.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const next = PERIODS[nextIdx];
    onChange(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="lb-periods" role="tablist" aria-label="Leaderboard timeframe" onKeyDown={onKeyDown}>
      {PERIODS.map((p) => (
        <button
          key={p}
          ref={(el) => {
            refs.current[p] = el;
          }}
          type="button"
          role="tab"
          id={`lb-tab-${p}`}
          aria-selected={period === p}
          aria-controls="lb-board-panel"
          tabIndex={period === p ? 0 : -1}
          onClick={() => onChange(p)}
        >
          {PERIOD_META[p].label}
        </button>
      ))}
    </div>
  );
}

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
            <span className="lb-login">@{entry.displayLogin}</span>
            <span className="lb-league-m" style={{ color: LEAGUE_COLORS[entry.league] }}>
              {LEAGUE_LABELS[entry.league]}
            </span>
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
    <details className="lb-embed">
      <summary>Add this card to your GitHub README</summary>
      <div className="lb-embed__head">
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
    </details>
  );
}

function MyCard({
  entry,
  total,
  result,
  period,
  embedLogin,
  onRefresh,
  refreshing,
}: {
  entry: RankedEntry | null;
  total: number;
  result: CheckResult | null;
  period: Period;
  embedLogin: string | null;
  onRefresh?: () => void;
  refreshing: boolean;
}) {
  const earnedById = new Map(entry?.badges.map((b) => [b.id, b]));
  const meta = PERIOD_META[period];
  const stats: readonly (readonly [string, number])[] = entry
    ? [
        ["PRs", entry.prs],
        ["Commits", entry.commits],
        ["Reviews", entry.reviews],
        ["Repos", entry.repos],
        period === "year" ? ["Active weeks", entry.activeWeeks] : ["Active days", entry.activeDays ?? 0],
        ["Best streak", entry.longestStreak],
      ]
    : [];

  return (
    <aside className="lb-me" aria-label="Your rank card">
      {entry ? (
        <>
          {result && period === "year" && <Movement result={result} />}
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
              <span>Pulse · {meta.short}</span>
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
            {stats.map(([label, value]) => (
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
          <strong>{meta.emptyCardTitle}</strong>
          <span>{meta.emptyCardBody}</span>
          {period !== "year" && onRefresh && (
            <button type="button" className="btn btn--sm btn--primary lb-me__refresh" onClick={onRefresh} disabled={refreshing}>
              {refreshing ? <Loader2 className="spin" size={14} aria-hidden /> : <RefreshCw size={14} aria-hidden />}
              {refreshing ? "Refreshing…" : "Refresh rank"}
            </button>
          )}
        </div>
      )}

      <div className="lb-badges">
        <h3>
          Badges <span>{entry ? `${earnedById.size} of ${BADGE_RULES.length}` : `${BADGE_RULES.length} to earn`}</span>
        </h3>
        {period !== "year" && <p className="lb-badges__note">Rank badges: this tab · Milestones: 12m</p>}
        <ul>
          {BADGE_RULES.map((b) => {
            const earnedBadge = earnedById.get(b.id);
            const has = !!earnedBadge;
            const desc =
              earnedBadge?.description ??
              (b.id === "podium"
                ? `Top 3 on ${meta.rankBoard}`
                : b.id === "top10"
                  ? `Top 10 on ${meta.rankBoard}`
                  : b.description);
            return (
              <li key={b.id} className={has ? "is-earned" : ""} title={`${desc}${has ? "" : " (locked)"}`}>
                {has ? <Award size={13} aria-hidden /> : <Lock size={12} aria-hidden />}
                {b.label}
              </li>
            );
          })}
        </ul>
      </div>

      {embedLogin && <ReadmeEmbed login={embedLogin} />}
    </aside>
  );
}

export default function LeaderboardPage() {
  useDocumentTitle("Leaderboard");
  const qc = useQueryClient();
  const { data: session, error: sessionError } = authClient.useSession();
  // Sessions from before the login fix carry no GitHub login; they still count as signed in.
  const signedIn = !!session?.user;
  const login = (session?.user as { login?: string | null } | undefined)?.login || null;
  const [period, setPeriod] = useState<Period>(readInitialPeriod);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [username, setUsername] = useState("");
  const [localError, setLocalError] = useState<LeaderboardApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const selectPeriod = (next: Period) => {
    setPeriod(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "year") url.searchParams.delete("period");
    else url.searchParams.set("period", next);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };
  // Signed-in users see their own username in the field.
  const [prefilled, setPrefilled] = useState<string | null>(null);
  if (login && prefilled !== login) {
    setPrefilled(login);
    if (!username) setUsername(login);
  }

  const meLogin = login?.toLowerCase() ?? null;
  const board = useQuery({
    queryKey: ["leaderboard", LIMIT, meLogin, period],
    queryFn: ({ signal }) => fetchBoard(LIMIT, meLogin, signal, period),
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    meta: { persist: false },
    retry: (n, e) => !(e instanceof LeaderboardApiError && e.status === 503) && n < 2,
  });

  const check = useMutation({
    mutationFn: ({ username, dev = false }: { username: string; dev?: boolean }) => checkMyRank(username, dev),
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
    if (!signedIn || autoRan.current) return;
    const typed = sessionStorage.getItem(CHECK_AFTER_SIGN_IN);
    if (typed === null) return;
    autoRan.current = true;
    sessionStorage.removeItem(CHECK_AFTER_SIGN_IN);
    const mismatch = !!login && !!typed && typed.toLowerCase() !== login.toLowerCase();
    const who = login ?? typed;
    if (!who) return;
    check.mutate({ username: who }, {
      onSettled: () => {
        if (mismatch) setNotice(`You signed in as @${login}, so we checked @${login}'s rank. You can only check your own.`);
      },
    });
  }, [signedIn, login, check]);

  const me = result?.entry.login ?? login?.toLowerCase() ?? null;
  const top = board.data?.top ?? [];
  const meInTop = !!me && top.some((e) => e.login === me);
  // Freshest first: the board (refreshes every 20 s), then the last check (year only).
  const myEntry = (me && top.find((e) => e.login === me)) || board.data?.me || (period === "year" ? result?.entry : null) || null;
  const embedLogin = myEntry?.displayLogin ?? result?.entry.displayLogin ?? null;
  const isSwitching = board.isPlaceholderData && board.isFetching;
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
    if (signedIn) {
      if (login && typed.toLowerCase() !== login.toLowerCase()) {
        setLocalError(new LeaderboardApiError(0, "not_you", `You're signed in as @${login}. You can only check your own rank.`));
        return;
      }
      check.mutate({ username: login ?? typed });
      return;
    }
    if (import.meta.env.DEV && sessionError) {
      // Local development without GitHub sign-in configured: rank any username.
      check.mutate({ username: typed, dev: true });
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
        <div className="lb-top">
        <header className="lb-head">
          <span className="eyebrow">
            <Trophy size={14} aria-hidden /> Live leaderboard
          </span>
          <h1>Where do you rank?</h1>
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
              <span>
                You're <strong>#{formatNumber(result.entry.rank)}</strong> of {formatNumber(result.total)} with a Pulse of{" "}
                <strong>{result.entry.score.toFixed(1)}</strong>.
              </span>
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
        </section>

        </div>

        <div className="lb-layout">
        <section className="lb-board" aria-labelledby="lb-board-title">
          <div className="lb-board__head">
            <h2 id="lb-board-title">Top {LIMIT}</h2>
            <PeriodTabs period={period} onChange={selectPeriod} />
            <span className="lb-live">
              <Radio size={14} aria-hidden /> Live
              {board.data && <> · {formatNumber(board.data.total)} developers</>}
              {board.dataUpdatedAt > 0 && <> · updated {formatRelative(new Date(board.dataUpdatedAt).toISOString())}</>}
            </span>
          </div>

          <div id="lb-board-panel" role="tabpanel" aria-labelledby={`lb-tab-${period}`}>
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
              <p className="lb-empty">{PERIOD_META[period].emptyBoard}</p>
            ) : (
              <ol className={`lb-list${isSwitching ? " is-switching" : ""}`} aria-busy={isSwitching || undefined}>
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
          </div>
        </section>
        <div ref={cardRef} className={`lb-me-wrap${myEntry ? " has-entry" : ""}`}>
          <MyCard
            entry={myEntry}
            total={board.data?.total ?? (period === "year" ? result?.total : 0) ?? 0}
            result={result}
            period={period}
            embedLogin={embedLogin}
            onRefresh={
              signedIn || (import.meta.env.DEV && sessionError && username.trim())
                ? () => {
                    const who = login ?? username.trim().replace(/^@/, "");
                    if (!who) return;
                    check.mutate({ username: who, dev: !signedIn && import.meta.env.DEV && !!sessionError });
                  }
                : undefined
            }
            refreshing={check.isPending}
          />
        </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ExternalLink, Flame, Loader2, Medal, Radio, ShieldCheck, Trophy } from "lucide-react";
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
  TIER_COLORS,
  TIER_LABELS,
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
            {entry.streak > 0 && (
              <span className="lb-meta" title={`${entry.streak}-day streak`}>
                <Flame size={12} aria-hidden />
                {entry.streak}
              </span>
            )}
            {me && <em className="lb-you">You</em>}
          </span>
        </span>
        <span className="lb-tier" style={{ color: TIER_COLORS[entry.tier] }}>
          {TIER_LABELS[entry.tier]}
        </span>
        <span className="lb-score">
          {formatNumber(entry.score)}
          <small>pts</small>
        </span>
        <ExternalLink className="lb-out" size={15} aria-hidden />
      </a>
    </li>
  );
}

function ResultCard({ result }: { result: CheckResult }) {
  const { entry, total, previousRank, checksLeft } = result;
  const moved = previousRank === null ? null : previousRank - entry.rank;
  return (
    <div className="lb-result" role="status">
      <img src={avatar(entry.avatarUrl, 128)} alt="" width={56} height={56} referrerPolicy="no-referrer" />
      <div className="lb-result__text">
        <span className="lb-result__kicker">{previousRank === null ? "You're on the board" : "Rank updated"}</span>
        <strong>
          #{formatNumber(entry.rank)} <span>of {formatNumber(total)}</span>
        </strong>
        <span className="lb-result__meta">
          {formatNumber(entry.score)} / 1000 · {TIER_LABELS[entry.tier]} · Level {entry.level}
          {moved !== null && moved !== 0 && (
            <span className={moved > 0 ? "lb-up" : "lb-down"}>
              {moved > 0 ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />}
              {Math.abs(moved)} {Math.abs(moved) === 1 ? "place" : "places"}
            </span>
          )}
        </span>
        <span className="lb-result__stats">
          {formatNumber(entry.activeDays)} active days · {formatNumber(entry.streak)}-day streak · {formatNumber(entry.commits)} commits ·{" "}
          {formatNumber(entry.prs)} PRs · {formatNumber(entry.reviews)} reviews · {formatNumber(entry.repos)} repos
        </span>
      </div>
      <span className="lb-result__left">
        {checksLeft} {checksLeft === 1 ? "check" : "checks"} left today
      </span>
    </div>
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
  // Signed-in users see their own username in the field.
  const [prefilled, setPrefilled] = useState<string | null>(null);
  if (login && prefilled !== login) {
    setPrefilled(login);
    if (!username) setUsername(login);
  }

  const board = useQuery({
    queryKey: ["leaderboard", LIMIT],
    queryFn: ({ signal }) => fetchBoard(LIMIT, signal),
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
    sessionStorage.setItem(CHECK_AFTER_SIGN_IN, typed);
    void signInWithGithub("/leaderboard");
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
            Enter your GitHub username and GitBuddy scores your contribution activity, then puts you on the board. Check again any time
            to update your rank.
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
            <button type="submit" className="btn btn--primary btn--lg" disabled={check.isPending}>
              {check.isPending ? <Loader2 className="spin" size={17} aria-hidden /> : <Trophy size={17} aria-hidden />}
              {check.isPending ? "Checking…" : "Check rank"}
            </button>
          </form>

          {result && <ResultCard result={result} />}
          {notice && <p className="lb-notice">{notice}</p>}
          {err && (
            <p className="lb-error" role="alert">
              {err.message}
              {err.code === "sign_in_required" && (
                <button type="button" className="btn btn--sm" onClick={() => void signInWithGithub("/leaderboard")}>
                  Sign in
                </button>
              )}
            </p>
          )}
          <p className="lb-rules">
            <ShieldCheck size={14} aria-hidden /> You'll sign in with GitHub to confirm it's you (read-only). 3 checks per account per day. Too many checks from one network blocks it for 24 hours.
          </p>
        </section>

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
              {result && !meInTop && (
                <>
                  <li className="lb-gap" aria-hidden>
                    ···
                  </li>
                  <Row entry={result.entry} me />
                </>
              )}
            </ol>
          )}

        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

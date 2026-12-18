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
  const { data: session, isPending: sessionPending, error: sessionError } = authClient.useSession();
  const login = (session?.user as { login?: string } | undefined)?.login ?? null;
  const [result, setResult] = useState<CheckResult | null>(null);
  const [devName, setDevName] = useState("");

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
    if (sessionStorage.getItem(CHECK_AFTER_SIGN_IN)) {
      autoRan.current = true;
      sessionStorage.removeItem(CHECK_AFTER_SIGN_IN);
      check.mutate(undefined);
    }
  }, [login, check]);

  const startSignIn = () => {
    sessionStorage.setItem(CHECK_AFTER_SIGN_IN, "1");
    void signInWithGithub("/leaderboard");
  };

  const me = result?.entry.login ?? login?.toLowerCase() ?? null;
  const top = board.data?.top ?? [];
  const meInTop = !!me && top.some((e) => e.login === me);
  const err = check.error instanceof LeaderboardApiError ? check.error : check.error ? new LeaderboardApiError(0, "unknown", "Something went wrong. Please try again.") : null;
  const notConfigured = board.error instanceof LeaderboardApiError && board.error.status === 503;
  const signInUnavailable = !!sessionError;

  const submitDev = (e: FormEvent) => {
    e.preventDefault();
    if (devName.trim()) check.mutate(devName.trim());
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
            Sign in with GitHub and GitBuddy scores your contribution activity, then puts you on the board. Check again any time to
            update your rank.
          </p>
        </header>

        <section className="lb-check" aria-label="Check your rank">
          {sessionPending ? (
            <div className="lb-check__row">
              <span className="lb-skel lb-skel--btn" />
            </div>
          ) : login ? (
            <div className="lb-check__row">
              <img className="lb-check__avatar" src={avatar(session?.user.image ?? `https://github.com/${login}.png`, 80)} alt="" width={40} height={40} referrerPolicy="no-referrer" />
              <div className="lb-check__who">
                <span>Signed in as</span>
                <strong>@{login}</strong>
              </div>
              <button type="button" className="btn btn--primary btn--lg" onClick={() => check.mutate(undefined)} disabled={check.isPending}>
                {check.isPending ? <Loader2 className="spin" size={17} aria-hidden /> : <Trophy size={17} aria-hidden />}
                {check.isPending ? "Scoring your activity…" : result ? "Check again" : "Check my rank"}
              </button>
            </div>
          ) : (
            <div className="lb-check__row lb-check__row--signin">
              <div className="lb-check__who">
                <strong>Check your rank</strong>
                <span>Sign in with GitHub so we can score your own activity. Read-only: no repository access.</span>
              </div>
              <button type="button" className="btn btn--github btn--lg" onClick={startSignIn} disabled={signInUnavailable}>
                <GithubIcon size={17} /> Sign in with GitHub
              </button>
            </div>
          )}

          {import.meta.env.DEV && !login && (
            <form className="lb-dev" onSubmit={submitDev}>
              <label htmlFor="lb-dev-name">Development only: rank any username</label>
              <div>
                <input id="lb-dev-name" value={devName} onChange={(e) => setDevName(e.target.value)} placeholder="octocat" autoComplete="off" />
                <button type="submit" className="btn" disabled={check.isPending || !devName.trim()}>
                  Check
                </button>
              </div>
            </form>
          )}

          {result && <ResultCard result={result} />}
          {err && (
            <p className="lb-error" role="alert">
              {err.message}
              {err.code === "sign_in_required" && (
                <button type="button" className="btn btn--sm" onClick={startSignIn}>
                  Sign in
                </button>
              )}
            </p>
          )}
          <p className="lb-rules">
            <ShieldCheck size={14} aria-hidden /> 3 checks per account per day. Too many checks from one network blocks it for 24 hours.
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
            <p className="lb-empty">No one is on the board yet. Sign in and be the first.</p>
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

          <p className="lb-formula">
            Score out of 1000: consistency 30% (active days in the last year and your current streak), impact 30% (pull requests,
            plus half credit for reviews), volume 25% (commits) and breadth 15% (repositories in the last year). Each is log-scaled,
            then blended with your percentile on the board. Ranking rules adapted from{" "}
            <a href="https://github.com/Priyanshu-byte-coder/devtrack" target="_blank" rel="noopener noreferrer">
              DevTrack
            </a>{" "}
            (MIT).
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

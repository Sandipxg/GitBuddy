import { memo, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, ArrowUp, BookOpen, ExternalLink, Flame, Loader2, Medal as MedalIcon, Radio, Trophy, UserRound } from "lucide-react";
import { Medal, Shape } from "../components/leaderboard/Medal";
import { Movement } from "../components/leaderboard/RankParts";
import GithubIcon from "../components/GithubIcon";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient, signInWithGithub } from "../lib/authClient";
import { formatNumber, formatRelative } from "../lib/format";
import { navigate, useRoute } from "../lib/router";
import { normalizeUsername } from "../lib/github";
import { filterBoard } from "../lib/filterBoard";
import { onNavClick } from "../lib/navClick";
import {
  CHECK_AFTER_SIGN_IN,
  checkMyRank,
  fetchBoard,
  LeaderboardApiError,
  LEAGUE_ICONS,
  LEAGUE_LABELS,
  LEAGUES,
  TIER_NAMES,
  type CheckResult,
  type League,
  type RankedEntry,
} from "../lib/leaderboard";

const LIMIT = 50;

function retryBoard(n: number, e: Error): boolean {
  return !(e instanceof LeaderboardApiError && e.status === 503) && n < 2;
}

function avatar(url: string, size = 80): string {
  return url + (url.includes("?") ? "&" : "?") + `s=${size}`;
}

/** Joins pages into one list. The first page is the freshest, so it wins when someone is on two pages. */
function joinPages(pages: RankedEntry[][]): RankedEntry[] {
  const seen = new Set<string>();
  return pages.flat().filter((e) => !seen.has(e.login) && seen.add(e.login));
}

function RankBadge({ rank }: { rank: number }) {
  if (rank <= 3) {
    return (
      <span className={`lb-rank lb-rank--${rank}`}>
        <MedalIcon size={18} aria-hidden />
        {rank}
      </span>
    );
  }
  return <span className="lb-rank">{rank}</span>;
}

/** What a row shows: when nothing here changes, the 20-second refresh skips the row. */
type BoardRowEntry = RankedEntry & { movement?: number | null };

const rowKey = (e: BoardRowEntry) =>
  [e.login, e.displayLogin, e.name, e.avatarUrl, e.rank, e.movement, e.score, e.league, e.level, e.title, e.currentStreak, e.badges.map((b) => b.id + b.tier).join(".")].join("|");

const Row = memo(RowView, (a, b) => a.me === b.me && rowKey(a.entry) === rowKey(b.entry));

function RowMovement({ movement }: { movement?: number | null }) {
  if (movement === null || movement === undefined) return <span className="lb-movement lb-movement--new">New</span>;
  if (movement === 0) return <span className="lb-movement lb-movement--same" title="No rank change">—</span>;
  const up = movement > 0;
  return (
    <span className={`lb-movement ${up ? "lb-up" : "lb-down"}`} title={`${Math.abs(movement)} place${Math.abs(movement) === 1 ? "" : "s"} ${up ? "up" : "down"}`}>
      {up ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />}
      {Math.abs(movement)}
    </span>
  );
}

function RowView({ entry, me }: { entry: BoardRowEntry; me: boolean }) {
  // Without a label, a screen reader reads the numbers in the row one after another.
  const details = [
    `${LEAGUE_LABELS[entry.league]} league`,
    `Pulse ${entry.score.toFixed(1)}`,
    `${entry.title}, level ${entry.level}`,
    entry.currentStreak > 0 && `${entry.currentStreak}-day streak`,
    (entry.movement === null || entry.movement === undefined) && "new to the daily snapshots",
    entry.movement !== null && entry.movement !== undefined && entry.movement !== 0 && `${Math.abs(entry.movement)} place${Math.abs(entry.movement) === 1 ? "" : "s"} ${entry.movement > 0 ? "up" : "down"}`,
    entry.badges.length > 0 && `badges: ${entry.badges.map((b) => b.label).join(", ")}`,
  ].filter(Boolean);
  const label =
    `Rank ${entry.rank}${me ? " (you)" : ""}: ${entry.name || entry.displayLogin} (@${entry.displayLogin}), ` +
    `${details.join(", ")}. Opens GitHub profile.`;
  const hiddenTitle = entry.badges.slice(3).map((b) => `${TIER_NAMES[b.tier]} · ${b.label}`).join("\n");
  return (
    <li>
      <a
        className={`lb-row${me ? " is-me" : ""}`}
        href={`https://github.com/${encodeURIComponent(entry.displayLogin)}`}
        target="_blank"
        rel="noopener noreferrer"
        title={`Open @${entry.displayLogin} on GitHub`}
        aria-label={label}
      >
        <span className="lb-rank-cell">
          <RankBadge rank={entry.rank} />
          <RowMovement movement={entry.movement} />
        </span>
        <img className="lb-avatar" src={avatar(entry.avatarUrl)} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" />
        <span className="lb-who">
          <strong>{entry.name || entry.displayLogin}</strong>
          <span>
            <span className="lb-login">@{entry.displayLogin}</span>
            <span className="lb-league-m" style={{ color: `var(--league-${entry.league}-text)` }}>
              {LEAGUE_LABELS[entry.league]}
            </span>
            <span className="lb-meta" title={`Level ${entry.level}`}>
              {entry.title} · Lv {entry.level}
            </span>
            {entry.currentStreak > 0 && (
              <span className="lb-meta" title={`${entry.currentStreak}-day streak`}>
                <Flame size={12} aria-hidden />
                {entry.currentStreak}
              </span>
            )}
            {me && <em className="lb-you">You</em>}
          </span>
        </span>
        {entry.badges.length > 0 ? (
          <span className="lb-row__badges" aria-hidden>
            {entry.badges.slice(0, 3).map((b) => (
              <span key={b.id} className="lb-row__patch" title={`${TIER_NAMES[b.tier]} · ${b.label}`}>
                <Medal id={b.id} icon={b.icon} tier={b.tier} size={30} />
              </span>
            ))}
            {entry.badges.length > 3 && <span className="lb-row__more" title={hiddenTitle}>+{entry.badges.length - 3}</span>}
          </span>
        ) : (
          <span className="lb-row__badges" aria-hidden />
        )}
        <span className="lb-tier" style={{ color: `var(--league-${entry.league}-text)` }}>
          <Shape name={LEAGUE_ICONS[entry.league]} size={13} />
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

/** "How ranking works": the guide lives on the Docs page. */
function GuideLink({ children }: { children: ReactNode }) {
  return (
    <a className="lb-guide-link" href="/docs" onClick={onNavClick({ name: "docs" })}>
      <BookOpen size={14} aria-hidden />
      {children}
    </a>
  );
}

function LeagueFilter({ league }: { league: League | null }) {
  return (
    <div className="lb-filter" role="group" aria-label="Filter by league">
      {[null, ...LEAGUES].map((l) => (
        <button
          key={l ?? "all"}
          type="button"
          className="chip"
          aria-pressed={league === l}
          onClick={() => navigate({ name: "leaderboard", league: l ?? undefined }, { replace: true, scroll: false })}
        >
          {l ? LEAGUE_LABELS[l] : "All"}
        </button>
      ))}
    </div>
  );
}

function BoardRows({ top, mine, me, league, children }: {
  top: RankedEntry[];
  mine: RankedEntry | null;
  me: string | null;
  league: League | null;
  /** Shown below the full list, but not below search results. */
  children: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const query = search.trim();
  const login = normalizeUsername(query)?.toLowerCase();
  const rows = filterBoard(top, query);
  const pinned = mine && filterBoard([mine], query)[0];
  const empty = !rows.length && !pinned;
  // Do not cache every partial handle, or reuse the profile cache's ten-minute lifetime.
  const requested = submitted && empty ? login : undefined;
  const lookup = useQuery({
    queryKey: ["leaderboard", "lookup", requested],
    queryFn: ({ signal }) => fetchBoard(1, requested, signal),
    enabled: !!requested,
    staleTime: 0,
    refetchInterval: 20_000,
    meta: { persist: false },
    retry: false,
  });
  const found = lookup.data?.me;

  return (
    <>
      <form
        className="lb-search"
        role="search"
        aria-label="Leaderboard"
        onSubmit={(event) => {
          event.preventDefault();
          if (empty && login) setSubmitted(true);
        }}
      >
        <label className="lb-form__field">
          <input
            type="search"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Search leaderboard by name or GitHub username"
            placeholder="Search name or @username"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setSubmitted(false);
            }}
          />
        </label>
        {empty && login && !submitted && (
          <button type="submit" className="lb-link">
            Find @{login} on the board
          </button>
        )}
      </form>
      {!empty ? (
        <ol className="lb-list">
          {rows.map((e) => (
            <Row key={e.login} entry={e} me={e.login === me} />
          ))}
          {pinned && (
            <>
              {!!rows.length && <li className="lb-gap" aria-hidden>···</li>}
              <Row entry={pinned} me />
            </>
          )}
        </ol>
      ) : !submitted || !login ? (
        <p className="lb-empty" role="status">No visible match. Try an exact GitHub username.</p>
      ) : lookup.isPaused ? (
        <p className="lb-empty" role="status">Offline. Search will resume when you reconnect.</p>
      ) : lookup.isPending ? (
        <p className="lb-empty" role="status">Searching the board…</p>
      ) : lookup.isError ? (
        <p className="lb-empty" role="alert">
          Search failed. <button type="button" className="lb-link" onClick={() => void lookup.refetch()}>Retry</button>
        </p>
      ) : !found ? (
        <p className="lb-empty" role="status">That username is not on the board yet.</p>
      ) : league && found.league !== league ? (
        <p className="lb-empty" role="status">This developer is in another league. Select All and search again.</p>
      ) : (
        <ol className="lb-list" aria-live="polite">
          <Row entry={found} me={found.login === me} />
        </ol>
      )}
      {!query && children}
    </>
  );
}

export default function LeaderboardPage() {
  const qc = useQueryClient();
  const route = useRoute();
  const league = (route.name === "leaderboard" && route.league) || null;
  useDocumentTitle(league ? `${LEAGUE_LABELS[league]} league · Leaderboard` : "Leaderboard");
  const { data: session, error: sessionError } = authClient.useSession();
  // Sessions from before the login fix carry no GitHub login; they still count as signed in.
  const signedIn = !!session?.user;
  const login = (session?.user as { login?: string | null } | undefined)?.login || null;
  const [result, setResult] = useState<CheckResult | null>(null);
  const [username, setUsername] = useState("");
  const [localError, setLocalError] = useState<LeaderboardApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  // Signed-in users see their own username in the field.
  const [prefilled, setPrefilled] = useState<string | null>(null);
  if (login && prefilled !== login) {
    setPrefilled(login);
    if (!username) setUsername(login);
  }

  const meLogin = login?.toLowerCase() ?? null;
  const board = useQuery({
    queryKey: ["leaderboard", LIMIT, meLogin, league],
    queryFn: ({ signal }) => fetchBoard(LIMIT, meLogin, signal, league),
    // Going back to a league loads it again, instead of showing its old rows as live.
    staleTime: 0,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    meta: { persist: false },
    retry: retryBoard,
  });

  // Rows below the first page, fetched by "Load more". Only the first page refreshes every 20 s.
  const more = useInfiniteQuery({
    queryKey: ["leaderboard", "more", LIMIT, league],
    queryFn: ({ signal, pageParam }) => fetchBoard(LIMIT, null, signal, league, pageParam),
    initialPageParam: LIMIT,
    getNextPageParam: (last) => (last.hasMore ? last.offset + LIMIT : undefined),
    // Nothing to load until the button is pressed; after that, refresh along with the board (e.g. after a check).
    enabled: (query) => query.state.data !== undefined,
    staleTime: 0,
    meta: { persist: false },
    retry: retryBoard,
  });

  // When someone enters or leaves the first page, the rows below shift: load them again so nobody is missing.
  const { refetch: refetchMore } = more;
  const hasMoreRows = !!more.data;
  const firstPage = board.data?.top.map((e) => e.login).sort().join() ?? null;
  const seen = useRef({ league, firstPage });
  useEffect(() => {
    const before = seen.current;
    if (firstPage === null) return;
    seen.current = { league, firstPage };
    if (hasMoreRows && before.firstPage !== null && before.league === league && before.firstPage !== firstPage) {
      void refetchMore({ cancelRefetch: false });
    }
  }, [league, firstPage, hasMoreRows, refetchMore]);

  // Your entry and the total don't depend on the league: keep them while another one loads or fails.
  const [latest, setLatest] = useState(board.data);
  if (board.data && board.data !== latest) setLatest(board.data);

  const check = useMutation({
    mutationFn: ({ username, dev = false }: { username: string; dev?: boolean }) => checkMyRank(username, dev),
    onSuccess: (r) => {
      setResult(r);
      void qc.invalidateQueries({ queryKey: ["leaderboard"] });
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
  const rows = joinPages([top, ...(more.data?.pages ?? []).map((p) => p.top)]);
  const canLoadMore = more.data ? more.hasNextPage : !!board.data?.hasMore;
  const meInRows = !!me && rows.some((e) => e.login === me);
  // Freshest first: the board (refreshes every 20 s), then the last check.
  const myEntry = (me && top.find((e) => e.login === me)) || (latest?.me?.login === me && latest?.me) || result?.entry || null;
  // Below a league's rows, your own row belongs only if you are in that league.
  const showMine = !!myEntry && !meInRows && (!league || myEntry.league === league);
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
          <GuideLink>How ranking works</GuideLink>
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

          {result && !check.isPending && <Movement result={result} />}
          {result && !check.isPending && (
            <p className="lb-success" role="status">
              <Trophy size={15} aria-hidden />
              <span>
                You're <strong>#{formatNumber(result.entry.rank)}</strong> of {formatNumber(result.total)} with a Pulse of{" "}
                <strong>{result.entry.score.toFixed(1)}</strong>.
              </span>
              <a className="lb-link" href="/me" onClick={onNavClick({ name: "me" })}>
                See your card and badges
              </a>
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

        {myEntry && (
          <a className="lb-mine" href="/me" onClick={onNavClick({ name: "me" })} aria-label={`You're number ${myEntry.rank}. Open My Profile for your card and badges.`}>
            <img src={avatar(myEntry.avatarUrl, 96)} alt="" width={40} height={40} referrerPolicy="no-referrer" />
            <span className="lb-mine__rank">#{formatNumber(myEntry.rank)}</span>
            <span className="lb-mine__who">
              <strong>You</strong>
              <span>
                Pulse {myEntry.score.toFixed(1)} · {LEAGUE_LABELS[myEntry.league]} league · {myEntry.badges.length} badges
              </span>
            </span>
            <span className="lb-mine__go">
              <UserRound size={16} aria-hidden /> My Profile <ArrowRight size={16} aria-hidden />
            </span>
          </a>
        )}

        <div className="lb-layout">
        <section className="lb-board" aria-labelledby="lb-board-title">
          <div className="lb-board__head">
            <h2 id="lb-board-title">
              Top {more.data ? rows.length : LIMIT}
              {league && ` in ${LEAGUE_LABELS[league]}`}
            </h2>
            <span className="lb-live">
              <Radio size={14} aria-hidden /> Live
              {latest && <> · {formatNumber(latest.total)} developers</>}
              {board.dataUpdatedAt > 0 && <> · updated {formatRelative(new Date(board.dataUpdatedAt).toISOString())}</>}
            </span>
          </div>
          <LeagueFilter league={league} />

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
            <div className="lb-empty">
              <p>Couldn't load the leaderboard. It'll retry in a few seconds.</p>
              <button type="button" className="btn btn--sm" disabled={board.isFetching} onClick={() => void board.refetch()}>
                {board.isFetching && <Loader2 className="spin" size={14} aria-hidden />}
                Try again
              </button>
            </div>
          ) : top.length === 0 && league ? (
            <p className="lb-empty">No one is in the {LEAGUE_LABELS[league]} league right now.</p>
          ) : top.length === 0 ? (
            <p className="lb-empty">No one is on the board yet. Check your rank and be the first.</p>
          ) : (
            <BoardRows top={rows} mine={showMine ? myEntry : null} me={me} league={league}>
              <p className="sr-only" role="status">
                {more.data && `Showing ${formatNumber(rows.length)} developers`}
              </p>
              {more.isFetchNextPageError && (
                <p className="lb-error lb-more-error" role="alert">
                  Couldn't load more developers. Please try again.
                </p>
              )}
              {canLoadMore && (
                <button type="button" className="btn lb-more" disabled={more.isFetchingNextPage} onClick={() => void more.fetchNextPage()}>
                  {more.isFetchingNextPage && <Loader2 className="spin" size={15} aria-hidden />}
                  {more.isFetchingNextPage ? "Loading…" : "Load more"}
                </button>
              )}
            </BoardRows>
          )}
        </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

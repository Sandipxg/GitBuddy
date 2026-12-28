import { memo, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookOpen, Check, ChevronDown, Copy, ExternalLink, Flame, Loader2, Medal as MedalIcon, Radio, Trophy } from "lucide-react";
import { Medal, Shape } from "../components/leaderboard/Medal";
import { partValue } from "../components/leaderboard/partValue";
import GithubIcon from "../components/GithubIcon";
import { SiteFooter, SiteNav } from "../components/SiteChrome";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient, signInWithGithub } from "../lib/authClient";
import { formatNumber, formatRelative } from "../lib/format";
import { navigate, useRoute } from "../lib/router";
import { onNavClick } from "../lib/navClick";
import {
  CHECK_AFTER_SIGN_IN,
  checkMyRank,
  fetchBoard,
  LeaderboardApiError,
  BADGE_FAMILIES,
  LEAGUE_COLORS,
  LEAGUE_ICONS,
  LEVEL_TITLES,
  TIER_NAMES,
  badgeProgress,
  contributionsForLevel,
  nextLeague,
  pulseBreakdown,
  LEAGUE_LABELS,
  LEAGUE_MIN,
  LEAGUES,
  readmeSnippet,
  type CheckResult,
  type League,
  type RankedEntry,
} from "../lib/leaderboard";

const LIMIT = 50;

function avatar(url: string, size = 80): string {
  return url + (url.includes("?") ? "&" : "?") + `s=${size}`;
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
const rowKey = (e: RankedEntry) =>
  [e.login, e.displayLogin, e.name, e.avatarUrl, e.rank, e.score, e.league, e.level, e.title, e.currentStreak, e.badges.map((b) => b.id + b.tier).join(".")].join("|");

const Row = memo(RowView, (a, b) => a.me === b.me && rowKey(a.entry) === rowKey(b.entry));

function RowView({ entry, me }: { entry: RankedEntry; me: boolean }) {
  // Without a label, a screen reader reads the numbers in the row one after another.
  const details = [
    `${LEAGUE_LABELS[entry.league]} league`,
    `Pulse ${entry.score.toFixed(1)}`,
    `${entry.title}, level ${entry.level}`,
    entry.currentStreak > 0 && `${entry.currentStreak}-day streak`,
    entry.badges.length > 0 && `badges: ${entry.badges.map((b) => b.label).join(", ")}`,
  ].filter(Boolean);
  const label =
    `Rank ${entry.rank}${me ? " (you)" : ""}: ${entry.name || entry.displayLogin} (@${entry.displayLogin}), ` +
    `${details.join(", ")}. Opens GitHub profile.`;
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
        <RankBadge rank={entry.rank} />
        <img className="lb-avatar" src={avatar(entry.avatarUrl)} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" />
        <span className="lb-who">
          <strong>{entry.name || entry.displayLogin}</strong>
          <span>
            <span className="lb-login">@{entry.displayLogin}</span>
            <span className="lb-league-m" style={{ color: LEAGUE_COLORS[entry.league] }}>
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
              <span key={b.id} title={`${TIER_NAMES[b.tier]} · ${b.label}`} style={{ display: "inline-flex", pointerEvents: "auto" }}>
                <Medal id={b.id} icon={b.icon} tier={b.tier} size={30} />
              </span>
            ))}
            {entry.badges.length > 3 && (
              <span
                className="lb-row__more"
                style={{ pointerEvents: "auto" }}
                title={entry.badges.slice(3).map((b) => `${TIER_NAMES[b.tier]} · ${b.label}`).join(", ")}
              >
                +{entry.badges.length - 3}
              </span>
            )}
          </span>
        ) : (
          <span className="lb-row__badges" aria-hidden />
        )}
        <span className="lb-tier" style={{ color: LEAGUE_COLORS[entry.league] }}>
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

function LevelBar({ entry }: { entry: RankedEntry }) {
  const from = contributionsForLevel(entry.level);
  const to = contributionsForLevel(entry.level + 1);
  const pct = Math.max(0, Math.min(100, ((entry.contributions - from) / (to - from)) * 100));
  const nextTitle = LEVEL_TITLES.find((t) => t.from > entry.level);
  return (
    <div className="lb-me__level">
      <div className="lb-me__levelhead">
        <span>
          <strong>{entry.title}</strong> · Level {entry.level}
        </span>
        <span>
          {formatNumber(Math.max(0, to - entry.contributions))} contributions to level {entry.level + 1}
        </span>
      </div>
      <span className="lb-bar" role="presentation">
        <i style={{ width: `${pct}%` }} />
      </span>
      {nextTitle && (
        <small>
          Next title: <strong>{nextTitle.title}</strong> at level {nextTitle.from}
        </small>
      )}
    </div>
  );
}

function PulseCard({ entry }: { entry: RankedEntry }) {
  const next = nextLeague(entry.score);
  const parts = pulseBreakdown(entry);
  const color = LEAGUE_COLORS[entry.league];
  const lo = LEAGUE_MIN[entry.league];
  const leaguePct = next ? ((entry.score - lo) / (next.min - lo)) * 100 : 100;
  return (
    <div className="lb-pulse">
      <div className="lb-pulse__head">
        <div>
          <span>Pulse</span>
          <strong>
            {entry.score.toFixed(1)}
            <small> / 100</small>
          </strong>
        </div>
        <span className="lb-tier lb-tier--pill" style={{ "--lg": color } as CSSProperties}>
          <Shape name={LEAGUE_ICONS[entry.league]} size={14} />
          {LEAGUE_LABELS[entry.league]} league
        </span>
      </div>
      <span className="lb-bar lb-bar--league" role="presentation" style={{ "--lg": color } as CSSProperties}>
        <i style={{ width: `${Math.max(2, Math.min(100, leaguePct))}%` }} />
      </span>
      <small className="lb-pulse__next">
        {next ? (
          <>
            <strong>{next.gap.toFixed(1)}</strong> Pulse to {LEAGUE_LABELS[next.league]}
          </>
        ) : (
          "Top league. Keep it up!"
        )}
      </small>
      <ul className="lb-parts" aria-label="Pulse breakdown">
        {parts.map((p) => (
          <li key={p.label}>
            <span className="lb-parts__label">
              {p.label}
              <small>{partValue(p.label, p.value)}</small>
            </span>
            <span className="lb-bar" role="presentation">
              <i style={{ width: `${(p.earned / p.points) * 100}%` }} />
            </span>
            <span className="lb-parts__pts">
              {p.earned.toFixed(1)}
              <small>/{p.points}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BadgeGrid({ entry }: { entry: RankedEntry | null }) {
  const progress = entry ? badgeProgress({ stats: entry, rank: entry.rank, joinOrder: entry.joinOrder }) : null;
  const earned = progress?.filter((p) => p.earned).length ?? 0;
  return (
    <div className="lb-bgrid">
      <h3>
        Badges <span>{progress ? `${earned} of ${BADGE_FAMILIES.length} earned` : `${BADGE_FAMILIES.length} to earn`}</span>
      </h3>
      <ul>
        {BADGE_FAMILIES.map((f, i) => {
          const p = progress?.[i];
          const b = p?.earned ?? null;
          const tip = b
            ? `${TIER_NAMES[b.tier]} · ${b.label}: ${b.description}`
            : `Locked: ${f.how}`;
          return (
            <li key={f.id} className={b ? "is-earned" : "is-locked"} title={tip}>
              <Medal id={f.id} icon={f.icon} tier={b?.tier ?? 1} locked={!b} size={46} />
              <span className="lb-bgrid__text">
                <strong>{b ? b.label : f.name}</strong>
                <small>
                  {p?.next
                    ? f.lowerIsBetter
                      ? `Reach the top ${p.next.threshold} for ${TIER_NAMES[p.next.tier]}`
                      : `${formatNumber(p.value ?? 0)} / ${formatNumber(p.next.threshold)} ${f.unit} for ${TIER_NAMES[p.next.tier]}`
                    : b
                      ? `${TIER_NAMES[b.tier]} · maxed`
                      : f.id === "founder"
                        ? "The first 100 spots are taken"
                        : `Bronze at ${f.label(f.thresholds[0])}`}
                </small>
                {p?.next && (
                  <span className="lb-bar lb-bar--thin" role="presentation">
                    <i style={{ width: `${p.progress * 100}%` }} />
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MyCard({ entry, total, result }: { entry: RankedEntry | null; total: number; result: CheckResult | null }) {
  // Phones and tablets: the breakdown, level and locked badges fold away so the board stays close.
  const [expanded, setExpanded] = useState(false);
  return (
    <aside className={`lb-me${expanded ? " is-expanded" : ""}`} aria-label="Your rank card">
      {entry ? (
        <>
          {result && <Movement result={result} />}
          <div className="lb-me__head">
            <img src={avatar(entry.avatarUrl, 128)} alt="" width={56} height={56} referrerPolicy="no-referrer" />
            <div>
              <strong>{entry.name || entry.displayLogin}</strong>
              <span>
                @{entry.displayLogin} · {entry.title}
              </span>
            </div>
            <div className="lb-me__rank">
              <strong>#{formatNumber(entry.rank)}</strong>
              <span>of {formatNumber(total)}</span>
            </div>
          </div>
          <PulseCard entry={entry} />
          <LevelBar entry={entry} />
        </>
      ) : (
        <div className="lb-me__empty">
          <Trophy size={22} aria-hidden />
          <strong>Your card appears here</strong>
          <span>Check your rank to see your Pulse breakdown, league, title, badge progress and README card.</span>
        </div>
      )}

      <BadgeGrid entry={entry} />

      <button type="button" className="lb-me__toggle" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        {expanded ? "Show less" : entry ? "Show Pulse breakdown and all badges" : "See all badges you can earn"}
        <ChevronDown size={16} aria-hidden />
      </button>

      {entry && <ReadmeEmbed login={entry.displayLogin} />}
    </aside>
  );
}

export default function LeaderboardPage() {
  useDocumentTitle("Leaderboard");
  const qc = useQueryClient();
  const route = useRoute();
  const league = (route.name === "leaderboard" && route.league) || null;
  const { data: session, error: sessionError } = authClient.useSession();
  // Sessions from before the login fix carry no GitHub login; they still count as signed in.
  const signedIn = !!session?.user;
  const login = (session?.user as { login?: string | null } | undefined)?.login || null;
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
    queryKey: ["leaderboard", LIMIT, meLogin, league],
    queryFn: ({ signal }) => fetchBoard(LIMIT, meLogin, signal, league),
    // Going back to a league loads it again, instead of showing its old rows as live.
    staleTime: 0,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
    meta: { persist: false },
    retry: (n, e) => !(e instanceof LeaderboardApiError && e.status === 503) && n < 2,
  });

  // Your entry and the total don't depend on the league: keep them while another one loads or fails.
  const [latest, setLatest] = useState(board.data);
  if (board.data && board.data !== latest) setLatest(board.data);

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
  // Freshest first: the board (refreshes every 20 s), then the last check.
  const myEntry = (me && top.find((e) => e.login === me)) || (latest?.me?.login === me && latest?.me) || result?.entry || null;
  // Below a league's rows, your own row belongs only if you are in that league.
  const showMine = !!myEntry && !meInTop && (!league || myEntry.league === league);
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
              <h2 id="lb-board-title">
                Top {LIMIT}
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
              <p className="lb-empty">Couldn't load the leaderboard. It'll retry in a few seconds.</p>
            ) : top.length === 0 && league ? (
              <p className="lb-empty">No one is in the {LEAGUE_LABELS[league]} league right now.</p>
            ) : top.length === 0 ? (
              <p className="lb-empty">No one is on the board yet. Check your rank and be the first.</p>
            ) : (
              <ol className="lb-list">
                {top.map((e) => (
                  <Row key={e.login} entry={e} me={e.login === me} />
                ))}
                {showMine && (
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
          <div ref={cardRef} className={`lb-me-wrap${myEntry ? " has-entry" : ""}`}>
            <MyCard entry={myEntry} total={latest?.total ?? result?.total ?? 0} result={result} />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

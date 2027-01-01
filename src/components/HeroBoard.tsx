import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2 } from "lucide-react";
import { authClient } from "../lib/authClient";
import { onNavClick } from "../lib/navClick";
import { fetchBoard, LeaderboardApiError, LEAGUE_LABELS, type RankedEntry } from "../lib/leaderboard";

const RANK_COLORS = ["var(--pl-orange)", "var(--pl-blue)", "var(--pl-ink)"];

function avatar(url: string): string {
  return url + (url.includes("?") ? "&" : "?") + "s=80";
}

function Row({ entry, me }: { entry: RankedEntry; me?: boolean }) {
  return (
    <li className={`hb-row${me ? " is-me" : ""}`}>
      <span className="hb-rank" style={me ? undefined : { background: RANK_COLORS[entry.rank - 1] ?? "var(--pl-ink)" }}>
        {entry.rank}
      </span>
      <img className="hb-avatar" src={avatar(entry.avatarUrl)} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" />
      <span className="hb-who">
        <strong>{me ? "You" : entry.name || entry.displayLogin}</strong>
        <span>{me ? `@${entry.displayLogin} · ${LEAGUE_LABELS[entry.league]}` : `${LEAGUE_LABELS[entry.league]} league${entry.title ? ` · ${entry.title}` : ""}`}</span>
      </span>
      <span className="hb-score">{entry.score.toFixed(1)}</span>
    </li>
  );
}

/**
 * The landing page's hero: the live top 3, plus your own row when you're
 * signed in and on the board. Reads the public leaderboard API.
 */
export default function HeroBoard() {
  const { data: session } = authClient.useSession();
  const login = ((session?.user as { login?: string | null } | undefined)?.login || "").toLowerCase() || null;
  const board = useQuery({
    queryKey: ["leaderboard", "hero", login],
    queryFn: ({ signal }) => fetchBoard(3, login, signal),
    refetchInterval: 20_000,
    meta: { persist: false },
    retry: 1,
  });
  const top = board.data?.top ?? [];
  const me = board.data?.me && !top.some((e) => e.login === board.data?.me?.login) ? board.data.me : null;
  const third = top[2];
  const gap = me && third ? Math.max(0, third.score - me.score) : null;

  return (
    <section className="hb" aria-label="Live leaderboard, top 3">
      <div className="hb-head">
        <div className="hb-head__title">
          <h2>Top 3</h2>
          <a className="hb-head__link" href="/leaderboard" onClick={onNavClick({ name: "leaderboard" })}>
            See the leaderboard <ArrowRight size={14} aria-hidden />
          </a>
        </div>
        <span className="hb-live">
          <span aria-hidden /> LIVE
        </span>
      </div>

      {board.isPending ? (
        <ol className="hb-list" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="hb-row hb-row--skeleton" />
          ))}
        </ol>
      ) : top.length === 0 ? (
        <p className="hb-empty">
          {board.isError ? "The board is taking a break. Try again in a minute." : "No one's on the board yet. Be the first!"}
          {board.isError && !(board.error instanceof LeaderboardApiError && board.error.status === 503) && (
            <>
              {" "}
              <button type="button" className="btn btn--sm" disabled={board.isFetching} onClick={() => void board.refetch()}>
                {board.isFetching && <Loader2 className="spin" size={14} aria-hidden />}
                Try again
              </button>
            </>
          )}
        </p>
      ) : (
        <ol className="hb-list">
          {top.map((e) => (
            <Row key={e.login} entry={e} />
          ))}
        </ol>
      )}

      <div className="hb-me">
        {me ? (
          <>
            <ol className="hb-list">
              <Row entry={me} me />
            </ol>
            {gap !== null && <p className="hb-gap">{gap.toFixed(1)} Pulse to the podium</p>}
          </>
        ) : (
          <a className="hb-cta" href="/leaderboard" onClick={onNavClick({ name: "leaderboard" })}>
            <span className="hb-rank hb-rank--you">?</span>
            <span className="hb-who">
              <strong>Where do you rank?</strong>
              <span>Check in seconds with GitHub</span>
            </span>
            <span aria-hidden>→</span>
          </a>
        )}
      </div>
    </section>
  );
}

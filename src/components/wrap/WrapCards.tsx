import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { GitPullRequest, MessageSquareText, CircleDot, Star, Sparkles, Trophy, Users } from "lucide-react";
import { Medal } from "../leaderboard/Medal";
import { formatNumber } from "../../lib/format";
import { LEAGUE_COLORS, LEAGUE_LABELS, type RankedEntry } from "../../lib/leaderboard";
import type { Wrap } from "../../lib/wrap";
import type { WrapMatch } from "../../server/wrapMatch";

/* ---------- Where your commits went: top 3 + started this year ---------- */
export function ReposCard({ w }: { w: Wrap }) {
  const max = Math.max(1, ...w.topRepos.map((r) => r.commits));
  const fresh = w.newRepoList.slice(0, 3);
  return (
    <div className="wrap-stack wc-repos">
      <p className="wrap-kicker">Where your commits went</p>
      <ol className="wc-top">
        {w.topRepos.map((r, i) => (
          <motion.li key={r.name + i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.12 }}>
            <span className="wc-top__n">{i + 1}</span>
            <span className="wc-top__body">
              <b>{r.name}</b>
              <span className="wc-top__bar">
                <motion.i
                  style={{ background: r.color ?? "#8b8b99" }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(6, (r.commits / max) * 100)}%` }}
                  transition={{ delay: 0.3 + i * 0.12, duration: 0.6 }}
                />
              </span>
            </span>
            <span className="wc-top__v">
              {formatNumber(r.commits)}
              <small>commits</small>
            </span>
          </motion.li>
        ))}
      </ol>
      <div className="wc-new">
        <p className="wc-new__head">
          <Sparkles size={16} aria-hidden /> Started this year
          <b>{formatNumber(w.newRepos)}</b>
        </p>
        {fresh.length > 0 ? (
          <div className="wc-new__list">
            {fresh.map((r) => (
              <span key={r.name} className="wc-chip">
                <i style={{ background: r.color ?? "#8b8b99" }} />
                {r.name}
                {r.stars > 0 && (
                  <em>
                    <Star size={12} aria-hidden /> {formatNumber(r.stars)}
                  </em>
                )}
              </span>
            ))}
            {w.newRepos > fresh.length && <span className="wc-chip wc-chip--more">+{w.newRepos - fresh.length} more</span>}
          </div>
        ) : (
          <p className="wc-muted">No new repositories this year. All in on the ones you had.</p>
        )}
      </div>
    </div>
  );
}

/* ---------- Language of the year: a donut ---------- */
const R = 44;
const C = 2 * Math.PI * R;

export function LanguageCard({ w }: { w: Wrap }) {
  const top = w.languages[0];
  const shown = w.languages.slice(0, 4);
  const rest = Math.max(0, 1 - shown.reduce((a, l) => a + l.share, 0));
  const parts = [...shown.map((l) => ({ name: l.name, color: l.color, share: l.share })), ...(rest > 0.005 ? [{ name: "Other", color: "#d9cfc2", share: rest }] : [])];
  let offset = 0;
  return (
    <div className="wrap-stack wc-lang">
      <p className="wrap-kicker">Your language of the year</p>
      <div className="wc-lang__row">
        <div className="wc-donut" role="img" aria-label={`${top.name}, ${Math.round(top.share * 100)}% of your commits`}>
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="53" fill="#fff" stroke="#141418" strokeWidth="3" />
            {parts.map((p, i) => {
              const len = Math.max(0.001, p.share * C - (parts.length > 1 ? 1.5 : 0));
              const el = (
                <circle
                  key={p.name}
                  className="wc-donut__seg"
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="15"
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 60 60)"
                  style={{ "--len": len, "--c": C, animationDelay: `${0.2 + i * 0.15}s` } as CSSProperties}
                />
              );
              offset += p.share * C;
              return el;
            })}
            <circle cx="60" cy="60" r="35" fill="#fbf6ee" stroke="#141418" strokeWidth="3" />
          </svg>
          <span className="wc-donut__mid">
            <b>{Math.round(top.share * 100)}%</b>
            <small>of commits</small>
          </span>
        </div>
        <div className="wc-lang__side">
          <h2 className="wrap-title wc-lang__name" style={{ "--lang": top.color } as CSSProperties}>
            {top.name}
          </h2>
          <ul className="wc-legend">
            {parts.map((p) => (
              <li key={p.name}>
                <i style={{ background: p.color }} />
                <span>{p.name}</span>
                <b>{Math.round(p.share * 100)}%</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="wrap-lead">
        {w.languages.length > 1 ? `${w.languages.length} languages this year, and ${top.name} led the way.` : `All ${top.name}, all year.`}
      </p>
    </div>
  );
}

/* ---------- Working with others: you in the middle of a network of people ---------- */
/** Seats around you in the network (percent of the hub box). */
const SEATS: [number, number][] = [
  [14, 22], [86, 20], [8, 70], [92, 68], [50, 4], [30, 92], [70, 92],
];
const PEOPLE = ["#ff5a1f", "#ffd84a", "#39d353", "#7c4ae6", "#4cc9f0", "#ff8aa0", "#ffb000"];

function Person({ color, size = 40 }: { color: string; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <circle cx="20" cy="20" r="18.5" fill={color} stroke="#141418" strokeWidth="2.5" />
      <circle cx="20" cy="16" r="6.5" fill="#fff" stroke="#141418" strokeWidth="2.2" />
      <path d="M8.5 32c2-6 6.5-9 11.5-9s9.5 3 11.5 9" fill="#fff" stroke="#141418" strokeWidth="2.2" />
    </svg>
  );
}

export function CollabCard({ w }: { w: Wrap }) {
  const rate = w.prsSampled ? Math.round((w.mergedPrs / w.prsSampled) * 100) : 0;
  const owners = w.prOwners.slice(0, SEATS.length);
  return (
    <div className="wrap-stack wc-collab">
      <p className="wrap-kicker">Working with others</p>
      <div className="wc-hub" role="img" aria-label={`You and ${w.prOwners.length} other accounts your pull requests landed in`}>
        <svg className="wc-hub__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {SEATS.map(([x, y], i) => (
            <line key={i} x1="50" y1="50" x2={x} y2={y} stroke="#141418" strokeWidth="1.6" strokeDasharray="3 3" style={{ animationDelay: `${-i * 0.4}s` }} />
          ))}
        </svg>
        {SEATS.map(([x, y], i) => {
          const o = owners[i];
          return (
            <motion.span
              key={i}
              className={`wc-seat${o ? " wc-seat--real" : ""}`}
              style={{ left: `${x}%`, top: `${y}%`, "--d": `${2.4 + (i % 3) * 0.5}s`, "--delay": `${-i * 0.35}s` } as CSSProperties}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", delay: 0.25 + i * 0.07 }}
              title={o ? `${o.login}: ${o.prs} pull request${o.prs === 1 ? "" : "s"}` : undefined}
            >
              {o?.avatarUrl ? (
                <img src={`${o.avatarUrl}${o.avatarUrl.includes("?") ? "&" : "?"}s=80`} alt="" width={44} height={44} crossOrigin="anonymous" />
              ) : (
                <Person color={PEOPLE[i % PEOPLE.length]} size={44} />
              )}
            </motion.span>
          );
        })}
        <span className="wc-hub__me">
          <img src={w.avatarUrl} alt="" width={76} height={76} crossOrigin="anonymous" />
          <em>you</em>
        </span>
        <motion.span className="wc-hub__rate" initial={{ scale: 0.3, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 8, opacity: 1 }} transition={{ type: "spring", delay: 0.6 }}>
          {w.prsSampled ? `${rate}%` : "—"}
          <small>merged</small>
        </motion.span>
      </div>
      <div className="wc-counters">
        <span>
          <GitPullRequest size={18} aria-hidden />
          <b>{formatNumber(w.prs)}</b>
          <small>pull requests</small>
        </span>
        <span>
          <MessageSquareText size={18} aria-hidden />
          <b>{formatNumber(w.reviews)}</b>
          <small>reviews</small>
        </span>
        <span>
          <CircleDot size={18} aria-hidden />
          <b>{formatNumber(w.issues)}</b>
          <small>issues</small>
        </span>
      </div>
      <p className="wrap-lead wc-landed-line">
        {w.prOwners.length > 0 ? (
          <>
            Your pull requests landed in <b>{w.prOwners.slice(0, 2).map((o) => o.login).join(", ")}</b>
            {w.prOwners.length > 2 ? ` and ${w.prOwners.length - 2} more` : ""}.
          </>
        ) : (
          "Next year: a pull request to someone else's project. Repo Buddy can find you a good first one."
        )}
      </p>
    </div>
  );
}

/* ---------- My badges on GitBuddy: rank, league, badges ---------- */
const SHOWN_BADGES = 6;

export function BadgesCard({ entry, total, login }: { entry: RankedEntry | null; total: number; login: string }) {
  if (!entry) {
    return (
      <div className="wrap-center wc-badges">
        <p className="wrap-kicker">My badges on GitBuddy</p>
        <span className="wc-badges__empty">
          <Trophy size={44} aria-hidden />
        </span>
        <h2 className="wrap-title">Not ranked yet</h2>
        <p className="wrap-lead">@{login} hasn't checked their rank on GitBuddy. One check puts you on the board and unlocks your badges.</p>
      </div>
    );
  }
  const many = entry.badges.length > SHOWN_BADGES;
  const shown = many ? entry.badges.slice(0, SHOWN_BADGES - 1) : entry.badges;
  const color = LEAGUE_COLORS[entry.league];
  return (
    <div className="wrap-stack wc-badges">
      <p className="wrap-kicker">My badges on GitBuddy</p>
      <div className="wc-rank">
        <span className="wc-rank__n">
          #{entry.rank}
          <small>of {formatNumber(total)}</small>
        </span>
        <span className="wc-rank__side">
          <span className="wc-league" style={{ "--league": color } as CSSProperties}>
            {LEAGUE_LABELS[entry.league]} league
          </span>
          <small>
            Pulse <b>{entry.score.toFixed(1)}</b> · {entry.title} · Lv {entry.level}
          </small>
        </span>
      </div>
      {entry.badges.length > 0 ? (
        <ul className="wc-medals">
          {shown.map((b, i) => (
            <motion.li key={b.id} initial={{ opacity: 0, scale: 0.4, rotate: -20 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: "spring", delay: 0.25 + i * 0.08 }}>
              <Medal id={b.id} icon={b.icon} tier={b.tier} size={62} label={b.label} />
              <small>{b.label}</small>
            </motion.li>
          ))}
          {many && (
            <li className="wc-medals__more">
              <b>+{entry.badges.length - shown.length}</b>
              <small>others</small>
            </li>
          )}
        </ul>
      ) : (
        <p className="wc-muted">No badges yet. Keep the streak going and they'll come.</p>
      )}
    </div>
  );
}

/* ---------- Your GitBuddy: nearest match on the board ---------- */
export function TwinCard({ w, match }: { w: Wrap; match: WrapMatch }) {
  const rows: [string, number, number][] = [
    ["Contributions", w.total, match.stats.contributions],
    ["Pull requests", w.prs, match.stats.prs],
    ["Longest streak", w.longestStreak, match.stats.longestStreak],
  ];
  return (
    <div className="wrap-stack wc-twin">
      <p className="wrap-kicker">Your GitBuddy</p>
      <div className="wc-twin__pair">
        <span className="wc-twin__av">
          <img src={w.avatarUrl} alt="" width={76} height={76} crossOrigin="anonymous" />
        </span>
        <motion.span className="wc-twin__match" initial={{ scale: 0.3, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ type: "spring", delay: 0.3 }}>
          {match.similarity}%
          <small>match</small>
        </motion.span>
        <span className="wc-twin__av wc-twin__av--them">
          <img src={match.avatarUrl} alt="" width={76} height={76} crossOrigin="anonymous" />
        </span>
      </div>
      <p className="wc-twin__who">
        <b>{match.name || `@${match.login}`}</b>
        <span>
          @{match.login} · #{match.rank} · <em style={{ "--league": LEAGUE_COLORS[match.league] } as CSSProperties}>{LEAGUE_LABELS[match.league]}</em>
        </span>
      </p>
      <table className="wc-vs">
        <thead>
          <tr>
            <th>You</th>
            <th />
            <th>
              <Users size={14} aria-hidden /> Them
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b]) => (
            <tr key={label}>
              <td className={a >= b ? "is-win" : ""}>{formatNumber(a)}</td>
              <th>{label}</th>
              <td className={b > a ? "is-win" : ""}>{formatNumber(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

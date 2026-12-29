import { useEffect, type CSSProperties } from "react";
import { BookOpen } from "lucide-react";
import {
  BADGE_FAMILIES,
  LEAGUE_BLURBS,
  LEAGUE_COLORS,
  LEAGUE_ICONS,
  LEAGUE_LABELS,
  LEAGUE_MIN,
  LEAGUES,
  LEVEL_TITLES,
  PULSE_PARTS,
  TIER_NAMES,
  contributionsForLevel,
  type BadgeId,
  type BadgeTier,
} from "../../lib/leaderboard";
import { formatNumber } from "../../lib/format";
import BadgeDetails from "./BadgeDetails";
import { revealBadge, useBadgeDialog } from "./badgeDialog";
import { Medal, Shape } from "./Medal";
import { partValue } from "./partValue";

const PART_HELP: Record<string, string> = {
  Regularity: "Weeks (out of 52) with at least one contribution.",
  "Pull requests": "Pull requests you opened, in any public repo.",
  Commits: "Commits on your contribution graph.",
  Reviews: "Pull request reviews you left for others.",
  Repositories: "Different repositories you contributed to.",
  Streak: "Your longest run of days in a row with a contribution.",
};

/** The ranking guide: Pulse, leagues, titles and every badge with its tiers. */
export default function RankingGuide() {
  const dialog = useBadgeDialog<{ id: BadgeId; tier: BadgeTier }>();

  // Arriving on /docs#badge-… (from the badge dialog, or a shared link).
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor.startsWith("badge-")) revealBadge(anchor);
  }, []);

  return (
    <section className="lb-guide" id="how-it-works" aria-labelledby="lb-guide-title">
      <header className="lb-guide__head">
        <span className="eyebrow">
          <BookOpen size={14} aria-hidden /> Guide
        </span>
        <h2 id="lb-guide-title">How ranking works</h2>
        <p>
          Everything comes from your public GitHub activity in the <strong>last 12 months</strong>, read when you press Check rank. Your
          score never depends on who else is on the board, only your rank does.
        </p>
      </header>

      <div className="lb-guide__grid">
        <article className="lb-guide__card">
          <h3>
            <span className="lb-guide__num">1</span> Pulse, your score
          </h3>
          <p>
            Pulse is a score from 0 to 100, made of six parts. Each part fills up fast at first and slows down later, so your first
            pull requests count the most and no single number can carry you to the top.
          </p>
          <ul className="lb-guide__parts">
            {PULSE_PARTS.map((p) => (
              <li key={p.label}>
                <span className="lb-guide__pts">{p.points}</span>
                <span>
                  <strong>{p.label}</strong>
                  <small>
                    {PART_HELP[p.label]} {p.label === "Streak" ? `A ${formatNumber(p.half)}-day streak earns` : `${partValue(p.label, p.half)} earn`} half
                    the points.
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </article>

        <article className="lb-guide__card">
          <h3>
            <span className="lb-guide__num">2</span> Leagues
          </h3>
          <p>Your league comes from your Pulse. Climb a league by raising any part of it.</p>
          <ol className="lb-guide__leagues">
            {[...LEAGUES].reverse().map((l, i, all) => {
              // Pulse has one decimal, so a league ends 0.1 below the next one.
              const upper = i === 0 ? "100" : (LEAGUE_MIN[all[i - 1]] - 0.1).toFixed(1);
              return (
                <li key={l} style={{ "--lg": LEAGUE_COLORS[l], "--lg-text": `var(--league-${l}-text)` } as CSSProperties}>
                  <span className="lb-guide__lgicon">
                    <Shape name={LEAGUE_ICONS[l]} size={18} />
                  </span>
                  <span>
                    <strong>{LEAGUE_LABELS[l]}</strong>
                    <small>{LEAGUE_BLURBS[l]}</small>
                  </span>
                  <span className="lb-guide__range">
                    {LEAGUE_MIN[l]}–{upper}
                  </span>
                </li>
              );
            })}
          </ol>
        </article>

        <article className="lb-guide__card">
          <h3>
            <span className="lb-guide__num">3</span> Levels and titles
          </h3>
          <p>
            Your level grows with your total contributions in the last 12 months, and every few levels unlock a new title. It's shown
            next to your name, on the board and on your README card.
          </p>
          <ol className="lb-guide__titles">
            {LEVEL_TITLES.map((t, i) => {
              const next = LEVEL_TITLES[i + 1];
              return (
                <li key={t.title}>
                  <strong>{t.title}</strong>
                  <span>
                    Level {t.from}
                    {next ? `–${next.from - 1}` : "+"}
                  </span>
                  <small>{t.from === 1 ? "from your first contribution" : `${formatNumber(contributionsForLevel(t.from))}+ contributions`}</small>
                </li>
              );
            })}
          </ol>
        </article>
      </div>

      <article className="lb-guide__card lb-guide__badges">
        <h3>
          <span className="lb-guide__num">4</span> Badges
        </h3>
        <p>
          {BADGE_FAMILIES.length} embroidered badges, most with four tiers: <span className="lb-tiername lb-tiername--1">Bronze</span>,{" "}
          <span className="lb-tiername lb-tiername--2">Silver</span>, <span className="lb-tiername lb-tiername--3">Gold</span> and{" "}
          <span className="lb-tiername lb-tiername--4">Legendary</span>. You always show the highest tier you've reached.
        </p>
        <ul className="lb-guide__families">
          {BADGE_FAMILIES.map((f) => (
            <li key={f.id}>
              <Medal id={f.id} icon={f.icon} tier={f.thresholds.length === 1 ? 3 : 4} size={56} />
              <div>
                <strong>{f.name}</strong>
                <p>{f.how}</p>
                <ul className="lb-guide__tiers">
                  {f.thresholds.map((t, i) => {
                    const tier = (f.thresholds.length === 1 ? 3 : i + 1) as BadgeTier;
                    return (
                      <li key={t}>
                        <button
                          type="button"
                          id={`badge-${f.id}-${tier}`}
                          data-trigger={`badge-${f.id}-${tier}`}
                          aria-haspopup="dialog"
                          aria-label={`${f.name}: ${TIER_NAMES[tier]} ${f.label(t)}, details`}
                          onClick={(e) => dialog.open({ id: f.id, tier }, e.currentTarget)}
                        >
                          <Medal id={f.id} icon={f.icon} tier={tier} size={26} />
                          <span>
                            <em>{TIER_NAMES[tier]}</em> {f.label(t)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      </article>
      <BadgeDetails open={!!dialog.target} selection={dialog.target} onClose={dialog.close} />
    </section>
  );
}

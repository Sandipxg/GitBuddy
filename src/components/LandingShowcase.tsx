import { useMemo } from "react";
import { ArrowRight, Check, IdCard } from "lucide-react";
import { Medal } from "./leaderboard/Medal";
import { renderCard } from "../server/card";
import { rankEntries } from "../server/scoring";
import { BADGE_FAMILIES, TIER_NAMES, type BadgeTier } from "../lib/leaderboard";
import { onNavClick } from "../lib/navClick";

const TIERS: BadgeTier[] = [1, 2, 3, 4];
const SHOWN = ["pull-requests", "streak", "commits", "reviews", "rank"] as const;

/** Landing: the badge families and their four tiers, with the real patch art. */
export function BadgesSection() {
  const families = BADGE_FAMILIES.filter((f) => (SHOWN as readonly string[]).includes(f.id));
  return (
    <section className="lp-section lp-section--alt" id="badges">
      <div className="lp-container lp-split lp-split--center">
        <div>
          <span className="eyebrow">Badges</span>
          <h2>Earn badges, tier by tier</h2>
          <p>
            {BADGE_FAMILIES.length} embroidered badges for real work: pull requests, streaks, commits, reviews, climbing the board and more. Each one has four
            tiers, Bronze, Silver, Gold and a glowing Legendary, and you can see exactly what the next one takes.
          </p>
          <ul className="lp-checklist">
            <li><Check size={16} aria-hidden /> From your last 12 months of public GitHub activity</li>
            <li><Check size={16} aria-hidden /> Locked tiers show what unlocks them</li>
            <li><Check size={16} aria-hidden /> Legendary is rare on purpose: 250 PRs, a 200-day streak, number 1</li>
          </ul>
        </div>
        <div className="lp-badges" role="img" aria-label="Badges with their Bronze, Silver, Gold and Legendary tiers">
          {families.map((f) => (
            <div key={f.id} className="lp-badges__row">
              <strong>{f.name}</strong>
              <span className="lp-badges__tiers">
                {TIERS.map((t) => (
                  <span key={t} className="lp-badges__tier" title={`${TIER_NAMES[t]} · ${f.label(f.thresholds[t - 1] ?? f.thresholds[0])}`}>
                    <Medal id={f.id} icon={f.icon} tier={t} size={52} />
                    <small>{TIER_NAMES[t]}</small>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* An example developer for the card on the landing page (made-up numbers). */
const [SAMPLE] = rankEntries([
  { login: "you", displayLogin: "you", name: "Your name", avatarUrl: "", checks: 1, firstCheckedAt: "2026-12-20T00:00:00Z", lastCheckedAt: "2026-12-28T00:00:00Z", activeWeeks: 44, currentStreak: 9, longestStreak: 34, contributions: 1240, commits: 980, prs: 112, reviews: 18, repos: 22 },
]);

/** Landing: the shareable profile card. */
export function CardSection() {
  const svg = useMemo(
    () => renderCard({ entry: { ...SAMPLE, rank: 12 }, total: 140 }, { login: "you", avatar: null, prefs: { color: "league", theme: "dark", badges: null, stats: true } }),
    [],
  );
  return (
    <section className="lp-section" id="card">
      <div className="lp-container lp-split lp-split--center">
        {/* Markup from renderCard: fixed shapes and escaped text only. */}
        <div className="lp-card" role="img" aria-label="An example GitBuddy profile card" dangerouslySetInnerHTML={{ __html: svg }} />
        <div>
          <span className="eyebrow">Your card</span>
          <h2>A profile card worth sharing</h2>
          <p>Your rank, Pulse, league, title and badges in one card that stays up to date every time you check your rank.</p>
          <ul className="lp-checklist">
            <li><Check size={16} aria-hidden /> Customize it: colours, theme and which badges to show</li>
            <li><Check size={16} aria-hidden /> Share it on LinkedIn or X: the link preview is your card</li>
            <li><Check size={16} aria-hidden /> Put it in your GitHub profile README, or download a PNG</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="/me" onClick={onNavClick({ name: "me" })}>
            <IdCard size={18} aria-hidden /> Get your card <ArrowRight size={17} aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}

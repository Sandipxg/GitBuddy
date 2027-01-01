import { ArrowRight, CalendarDays, Flame, Gift, Sparkles } from "lucide-react";
import { onNavClick } from "../lib/navClick";
import { buildPath, type Route } from "../lib/router";
import { defaultWrapYear } from "../lib/wrap";

const TO: Route = { name: "wrap", username: null };

/** Three tilted story cards: the shape of a wrap, without anyone's numbers. */
function WrapStack({ year }: { year: number }) {
  return (
    <div className="wrap-teaser__stack" aria-hidden>
      <span className="wrap-teaser__card wrap-teaser__card--1">
        <CalendarDays size={22} />
        <b>Your biggest day</b>
        <i className="wrap-teaser__heat" />
      </span>
      <span className="wrap-teaser__card wrap-teaser__card--2">
        <Flame size={22} />
        <b>Longest streak</b>
        <em>?? days</em>
      </span>
      <span className="wrap-teaser__card wrap-teaser__card--3">
        <Sparkles size={22} />
        <b>Your {year}, wrapped</b>
        <em>Your developer type</em>
      </span>
    </div>
  );
}

/** GitHub Wrap feature: a section on the landing page, a banner on the app home. */
export default function WrapTeaser({ variant }: { variant: "landing" | "home" }) {
  const year = defaultWrapYear();
  const cta = (
    <a className="btn btn--primary wrap-teaser__cta" href={buildPath(TO)} onClick={onNavClick(TO)}>
      <Gift size={16} aria-hidden /> Get my {year} Wrap <ArrowRight size={16} aria-hidden />
    </a>
  );
  if (variant === "home") {
    return (
      <section className="wrap-teaser wrap-teaser--home" aria-labelledby="wrap-teaser-title">
        <div className="wrap-teaser__text">
          <span className="wrap-teaser__tag">New</span>
          <h2 id="wrap-teaser-title">Your {year} on GitHub, wrapped</h2>
          <p>Biggest day, longest streak, top repos and languages, and your developer type, as a story you can share.</p>
          {cta}
        </div>
        <WrapStack year={year} />
      </section>
    );
  }
  return (
    <section className="lp-section wrap-teaser-section" id="wrap">
      <div className="lp-container">
        <div className="wrap-teaser wrap-teaser--landing">
          <div className="wrap-teaser__text">
            <span className="wrap-teaser__tag">New · GitHub Wrap</span>
            <h2>Your {year} on GitHub, wrapped</h2>
            <p>
              Every contribution from {year}, played back as a story: your biggest day, longest streak, busiest month, top repositories and
              languages, and the kind of developer you were. Save the card and share it.
            </p>
            {cta}
          </div>
          <WrapStack year={year} />
        </div>
      </div>
    </section>
  );
}

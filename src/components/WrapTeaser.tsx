import { ArrowRight, Gift, Sparkles } from "lucide-react";
import Backdrop from "./wrap/Backdrop";
import GithubIcon from "./GithubIcon";
import Buddy from "./wrap/Buddy";
import { FireIcon } from "./wrap/Fire";
import { onNavClick } from "../lib/navClick";
import { buildPath, type Route } from "../lib/router";
import { defaultWrapYear } from "../lib/wrap";

const TO: Route = { name: "wrap", username: null };

/** Three tilted mini slides, the real Paper look: starburst, fire and the developer type, with Bit waving. */
function WrapStack({ year }: { year: number }) {
  const progress = (on: number) => (
    <span className="wt-progress">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className={i < on ? "is-on" : ""} />
      ))}
    </span>
  );
  return (
    <div className="wrap-teaser__stack" aria-hidden>
      <span className="wt-card wt-card--1">
        <Backdrop kind="burst" sticker="Big number" salt={2} />
        {progress(2)}
        <span className="wt-body">
          <em>In {year} you made</em>
          <b className="wt-big">???</b>
          <small>contributions</small>
        </span>
      </span>
      <span className="wt-card wt-card--2">
        <Backdrop kind="fire" sticker="On fire" salt={4} />
        {progress(3)}
        <span className="wt-body wt-body--top">
          <FireIcon size={52} />
          <b className="wt-big wt-big--fire">??</b>
          <small>days in a row</small>
        </span>
      </span>
      <span className="wt-card wt-card--3">
        <Backdrop kind="confetti" sticker="This is you" salt={6} />
        {progress(5)}
        <span className="wt-body">
          <span className="wt-badge">
            <Sparkles size={26} />
          </span>
          <em>Your developer type</em>
          <b className="wt-type">The ???</b>
        </span>
      </span>
      <span className="wt-bit">
        <Buddy spot={{ pose: "wave", x: 0, y: 0, say: "Tap to play!" }} />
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
            <span className="wrap-teaser__note">
              <GithubIcon size={14} /> Sign in with GitHub to get your Wrap. Free, one click.
            </span>
          </div>
          <WrapStack year={year} />
        </div>
      </div>
    </section>
  );
}

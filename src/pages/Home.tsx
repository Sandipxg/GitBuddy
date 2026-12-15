import { motion } from "framer-motion";
import SearchBar from "../components/SearchBar";
import { RecentComparisons, RecentProfiles } from "../components/RecentSearches";
import { navigate } from "../lib/router";
import { SCORE_WEIGHTS, TIERS } from "../lib/analytics";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const EXAMPLES = ["torvalds", "gaearon", "sindresorhus", "yyx990803"];
const EXAMPLE_COMPARE = { first: "gaearon", second: "yyx990803" };

const FEATURES = [
  { icon: "🏆", title: "Developer score", text: "One transparent number from stars, forks, followers and original work, with a tier and the formula on show." },
  { icon: "🧬", title: "Languages & persona", text: "Language mix across every public repo, and the kind of developer it suggests." },
  { icon: "📈", title: "Activity timeline", text: "Projects created per year, recent pushes and how active the account is right now." },
  { icon: "🩺", title: "Repository health", text: "How many repos are original, documented, licensed and deployed." },
  { icon: "⚖️", title: "Head-to-head compare", text: "Two developers across ten metrics, with a clear winner per metric." },
  { icon: "🧭", title: "Repo Buddy", text: "Analytics for any repository and a clear verdict on whether a beginner should contribute." },
  { icon: "🔭", title: "Programs & projects", text: "Beginner issues from GSoC, GSSoC, CNCF, Hacktoberfest and any GitHub organization." },
  { icon: "📄", title: "PDF & share links", text: "Export a polished A4 report or copy a link that opens the same view." },
];

const fade = {
  hidden: { opacity: 0, y: 16 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.45, delay: i * 0.06 } }),
};

export default function Home() {
  useDocumentTitle(null);

  return (
    <div className="home">
      <section className="home-hero">
        <motion.span className="eyebrow" variants={fade} initial="hidden" animate="visible">
          Free · open source · no sign-in
        </motion.span>
        <motion.h1 variants={fade} initial="hidden" animate="visible" custom={1}>
          Understand any GitHub developer <span className="text-gradient">in seconds</span>
        </motion.h1>
        <motion.p className="home-hero__lead" variants={fade} initial="hidden" animate="visible" custom={2}>
          Scores, languages, activity and repository quality for any public profile, or put two developers side by side.
        </motion.p>

        <motion.div className="home-hero__search" variants={fade} initial="hidden" animate="visible" custom={3}>
          <SearchBar autoFocus onSearch={(u) => navigate({ name: "analyze", username: u })} />
          <div className="home-examples">
            <span>Try</span>
            {EXAMPLES.map((u) => (
              <button key={u} type="button" className="chip" onClick={() => navigate({ name: "analyze", username: u })}>
                {u}
              </button>
            ))}
            <span className="home-examples__sep" aria-hidden>
              ·
            </span>
            <button
              type="button"
              className="chip chip--accent"
              onClick={() => navigate({ name: "compare", ...EXAMPLE_COMPARE })}
            >
              {EXAMPLE_COMPARE.first} vs {EXAMPLE_COMPARE.second}
            </button>
          </div>
          <RecentProfiles />
          <RecentComparisons />
        </motion.div>
      </section>

      <section className="home-modes" aria-label="Choose a tool">
        <motion.button
          type="button"
          className="mode-card"
          onClick={() => navigate({ name: "analyze", username: null })}
          variants={fade}
          initial="hidden"
          animate="visible"
          custom={4}
        >
          <span className="mode-card__icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="m7 15 4-4 3 3 5-6" />
            </svg>
          </span>
          <span className="mode-card__body">
            <strong>Profile Analyzer</strong>
            <span>Deep dive into one developer: score, languages, timeline, repo audit.</span>
          </span>
          <span className="mode-card__arrow" aria-hidden>
            →
          </span>
        </motion.button>
        <motion.button
          type="button"
          className="mode-card mode-card--green"
          onClick={() => navigate({ name: "compare", first: null, second: null })}
          variants={fade}
          initial="hidden"
          animate="visible"
          custom={5}
        >
          <span className="mode-card__icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="7" cy="12" r="4" />
              <circle cx="17" cy="12" r="4" />
            </svg>
          </span>
          <span className="mode-card__body">
            <strong>Profile Comparison</strong>
            <span>Two developers, ten metrics, one scoreboard.</span>
          </span>
          <span className="mode-card__arrow" aria-hidden>
            →
          </span>
        </motion.button>
        <motion.button
          type="button"
          className="mode-card mode-card--purple"
          onClick={() => navigate({ name: "repo", owner: null, repo: null })}
          variants={fade}
          initial="hidden"
          animate="visible"
          custom={6}
        >
          <span className="mode-card__icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="m15.5 8.5-2 5-5 2 2-5z" />
            </svg>
          </span>
          <span className="mode-card__body">
            <strong>Repo Buddy</strong>
            <span>Is a repo good for your first contribution? Find projects to join.</span>
          </span>
          <span className="mode-card__arrow" aria-hidden>
            →
          </span>
        </motion.button>
      </section>

      <section className="home-section">
        <h2>What you get</h2>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <article key={f.title} className="feature-card">
              <span className="feature-card__icon" aria-hidden>
                {f.icon}
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section home-score">
        <div>
          <h2>How the score works</h2>
          <p>
            No black box. Every analysis shows exactly where the points come from, and the comparison uses the same formula.
          </p>
        </div>
        <div className="formula" aria-label="Developer score formula">
          <span>
            stars <b>×{SCORE_WEIGHTS.stars}</b>
          </span>
          <i>+</i>
          <span>forks</span>
          <i>+</i>
          <span>followers</span>
          <i>+</i>
          <span>
            original repos <b>×{SCORE_WEIGHTS.originalRepos}</b>
          </span>
        </div>
        <ol className="tier-ladder">
          {[...TIERS].reverse().map((t) => (
            <li key={t.id} className={`tier-ladder__step tier--${t.id}`}>
              <strong>{t.name}</strong>
              <span>{Number.isFinite(t.above) ? `> ${t.above}` : "0+"}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="site-footer">
        <p>
          Built with React, TypeScript and the GitHub REST API ·{" "}
          <a href="https://github.com/Sandipxg/Github_analyzer" target="_blank" rel="noreferrer">
            Source on GitHub
          </a>
        </p>
        <p className="site-footer__muted">Not affiliated with GitHub, Inc. Data is fetched live from public profiles.</p>
      </footer>
    </div>
  );
}

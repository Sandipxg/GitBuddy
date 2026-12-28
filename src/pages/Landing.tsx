import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, FileDown, GitPullRequestArrow, Search } from "lucide-react";
import { PrimaryCta, SiteFooter, SiteNav } from "../components/SiteChrome";
import HeroBoard from "../components/HeroBoard";
import { TOOLS } from "../components/tools";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { normalizedScore, SCORE_WEIGHTS, TIERS } from "../lib/analytics";
import { onNavClick } from "../lib/navClick";
import { PROGRAMS } from "../lib/programs";
import { buildPath } from "../lib/router";
import { useDocumentTheme } from "../hooks/useDocumentTheme";
import LogoLoop from "../components/reactbits/LogoLoop/LogoLoop";
import SpotlightCard from "../components/reactbits/SpotlightCard/SpotlightCard";


const fade = {
  hidden: { opacity: 0, y: 14 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.07, ease: [0.2, 0.7, 0.2, 1] as const } }),
};

const FAQ = [
  {
    q: "Is it free?",
    a: "Yes. GitBuddy is free and open source under the MIT licence. You can read every line of it on GitHub.",
  },
  {
    q: "Why do I need to sign in?",
    a: "GitHub allows only 60 anonymous API requests an hour, shared by everyone on your network, which runs out after a few searches. Signing in gives you your own 5,000 an hour. The app asks for your public profile and email only, never your repositories.",
  },
  {
    q: "What data does it use?",
    a: "Only public data from the official GitHub REST API: profiles, repositories, issues and pull requests. Nothing private is read.",
  },
  {
    q: "Do you store my data?",
    a: "Only for the leaderboard: when you check your rank, we save your GitHub login, name, avatar and activity numbers so you appear on the board. Your session lives in an encrypted cookie, your GitHub token is never stored, and analysis results are cached in your browser for a short while. We also count anonymous page views with Vercel Web Analytics, which uses no cookies.",
  },
  {
    q: "How is the developer score calculated?",
    a: "Stars, forks, followers and original repositories, each with a published weight, then mapped onto a log-scaled 0–100 score. Every analysis shows both the 0–100 score and the raw points.",
  },
  {
    q: "How does Repo Buddy decide if a repo is beginner friendly?",
    a: "It scores five things out of 100: recent activity, how maintainers handle pull requests, open beginner issues, contributor docs and community health. Archived repos are always flagged.",
  },
];

function RepoBuddySpotlight() {
  const checks = [
    ["Active", "41 commits in the last 90 days", 25, 25],
    ["Responsive maintainers", "78% of PRs merged, median 2 days", 18, 20],
    ["Beginner issues", "20 unassigned good first issues", 20, 20],
    ["Contributor docs", "README, CONTRIBUTING and a code of conduct", 18, 20],
    ["Healthy community", "214 contributors, 31% from outside", 13, 15],
  ] as const;
  return (
    <div className="lp-buddy-card" aria-hidden>
      <div className="lp-buddy-card__head">
        <div className="lp-ring" style={{ "--p": 94 } as CSSProperties}>
          <span>94</span>
        </div>
        <div>
          <span className="eyebrow">Verdict</span>
          <strong>Great first project</strong>
          <span>excalidraw/excalidraw</span>
        </div>
      </div>
      <ul>
        {checks.map(([title, detail, pts, max]) => (
          <li key={title}>
            <Check size={14} />
            <div>
              <strong>{title}</strong>
              <span>{detail}</span>
            </div>
            <em>
              {pts}/{max}
            </em>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Landing() {
  useDocumentTitle(null);
  const theme = useDocumentTheme();
  const programLogos = [
    ...PROGRAMS.map((p) => {
      const Icon = p.icon;
      return {
        node: (
          <span className="lp-logo">
            <Icon size={15} aria-hidden /> {p.short}
          </span>
        ),
        title: p.name,
      };
    }),
    { node: <span className="lp-logo">Any GitHub org</span>, title: "Any GitHub organization" },
  ];

  return (
    <div className="lp">
      <a className="skip-link" href="#top">
        Skip to content
      </a>
      <SiteNav current="landing" />

      <main id="top">
        <section className="lp-hero">
          <svg className="lp-ribbon" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            <defs>
              <path id="lp-ribbon-path" d="M -160 790 C 200 650, 560 880, 920 700 S 1320 300, 1620 240" />
            </defs>
            <use href="#lp-ribbon-path" className="lp-ribbon__band" />
            <text className="lp-ribbon__text" dominantBaseline="central">
              <textPath href="#lp-ribbon-path" startOffset="20">
                LIVE LEADERBOARD ✦ SWOC SEASON 7 ✦ CHECK YOUR RANK ✦ EARN BADGES ✦ ANALYZE ANY PROFILE ✦ FIND YOUR FIRST PR ✦ LIVE LEADERBOARD
              </textPath>
            </text>
          </svg>
          {/* Phones: a shorter curve under the board, where the wide one would be cropped away. */}
          <svg className="lp-ribbon lp-ribbon--mobile" aria-hidden="true" viewBox="0 0 400 200" preserveAspectRatio="none">
            <defs>
              <path id="lp-ribbon-path-m" d="M -40 150 C 60 100, 150 180, 250 120 S 380 40, 460 60" />
            </defs>
            <use href="#lp-ribbon-path-m" className="lp-ribbon__band" />
            <text className="lp-ribbon__text" dominantBaseline="central">
              <textPath href="#lp-ribbon-path-m" startOffset="10">
                LIVE LEADERBOARD ✦ SWOC SEASON 7 ✦ CHECK YOUR RANK ✦ EARN BADGES
              </textPath>
            </text>
          </svg>
          <div className="lp-container lp-hero__inner">
            <div className="lp-hero__copy">
              <motion.p className="lp-note lp-note--top" variants={fade} initial="hidden" animate="visible">
                3 checks a day, no spam
              </motion.p>
              <motion.h1 variants={fade} initial="hidden" animate="visible" custom={1}>
                Climb
                <br />
                the board
              </motion.h1>
              <motion.p className="lp-note lp-note--big" variants={fade} initial="hidden" animate="visible" custom={2}>
                then flex your rank
                <br />
                in your GitHub README
              </motion.p>
              <motion.p className="lp-hero__lead" variants={fade} initial="hidden" animate="visible" custom={2}>
                Analyze any GitHub profile, find a beginner-friendly repo for your first pull request, and see where you rank on a live
                leaderboard.
              </motion.p>
              <motion.div className="lp-hero__cta" variants={fade} initial="hidden" animate="visible" custom={3}>
                <a className="btn btn--primary btn--lg" href="/leaderboard" onClick={onNavClick({ name: "leaderboard" })}>
                  Check my rank
                </a>
                <PrimaryCta label="Analyze a profile" secondary />
              </motion.div>
            </div>
            <motion.div className="lp-hero__visual" variants={fade} initial="hidden" animate="visible" custom={3}>
              <p className="lp-note lp-note--board" aria-hidden>
                updated every 20 seconds
              </p>
              <span className="lp-sticker lp-sticker--tape" aria-hidden>
                SEASON 7
              </span>
              <span className="lp-sticker lp-sticker--star" aria-hidden />
              <HeroBoard />
            </motion.div>
          </div>
        </section>

        <section className="lp-strip" aria-label="Programs covered">
          <div className="lp-container">
            <p>Beginner issues and projects from</p>
            <LogoLoop
              logos={programLogos}
              speed={40}
              gap={18}
              logoHeight={40}
              pauseOnHover
              fadeOut
              fadeOutColor="var(--bg)"
              ariaLabel="Programs and organizations covered"
            />
          </div>
        </section>

        <section className="lp-section lp-demo" id="demo">
          <div className="lp-container">
            <header className="lp-section__head">
              <span className="eyebrow">Demo</span>
              <h2>GitBuddy in 20 seconds</h2>
              <p>Paste a repo and get a beginner verdict, find fresh good first issues, and score any GitHub profile.</p>
            </header>
            <div className="lp-demo__frame">
              <video
                className="lp-demo__video"
                src="/media/gitbuddy-demo.mp4"
                poster="/media/gitbuddy-demo.jpg"
                controls
                preload="none"
                playsInline
                width={1920}
                height={1080}
                aria-label="GitBuddy product demo, 20 seconds"
              />
            </div>
          </div>
        </section>

        <section className="lp-section" id="features">
          <div className="lp-container">
            <header className="lp-section__head">
              <span className="eyebrow">Features</span>
              <h2>Six tools, one place</h2>
              <p>Everything you need to size up a developer or pick your next open-source project.</p>
            </header>
            <div className="lp-bento">
              {TOOLS.map((t) => {
                const Icon = t.icon;
                return (
                  <SpotlightCard
                    key={t.id}
                    className="lp-feature"
                    theme={theme}
                    spotlightColor="rgba(255, 90, 31, 0.16)"
                    style={{ "--tone": t.tone } as CSSProperties}
                  >
                    <a className="lp-feature__link" href={buildPath(t.to)} onClick={onNavClick(t.to)}>
                      <span className="lp-feature__icon" aria-hidden>
                        <Icon size={18} strokeWidth={1.8} />
                      </span>
                      <h3>{t.title}</h3>
                      <p>{t.text}</p>
                    </a>
                  </SpotlightCard>
                );
              })}
            </div>
            <div className="lp-extras">
              <span>
                <FileDown size={15} aria-hidden /> PDF reports & JSON export
              </span>
              <span>
                <GitPullRequestArrow size={15} aria-hidden /> Shareable links for every view
              </span>
              <span>
                <Search size={15} aria-hidden /> Issue filters: difficulty, age, comments
              </span>
            </div>
          </div>
        </section>

        <section className="lp-section lp-section--alt" id="repo-buddy">
          <div className="lp-container lp-split">
            <div>
              <span className="eyebrow">Repo Buddy</span>
              <h2>Know if a repo is right for your first PR, before you start</h2>
              <p>
                Paste any repository. Repo Buddy checks how active it is, how maintainers treat outside pull requests, whether there are
                unclaimed beginner issues, and whether the docs will help you get started.
              </p>
              <ul className="lp-checklist">
                <li>
                  <Check size={16} aria-hidden /> A score out of 100 with the reasons behind it
                </li>
                <li>
                  <Check size={16} aria-hidden /> Warnings for archived, unlicensed or unanswered projects
                </li>
                <li>
                  <Check size={16} aria-hidden /> Compare two repos and get a recommendation
                </li>
              </ul>
              <a className="btn btn--primary" href="/repo" onClick={onNavClick({ name: "repo", owner: null, repo: null })}>
                Try Repo Buddy <ArrowRight size={15} aria-hidden />
              </a>
            </div>
            <RepoBuddySpotlight />
          </div>
        </section>

        <section className="lp-section" id="how">
          <div className="lp-container">
            <header className="lp-section__head">
              <span className="eyebrow">How it works</span>
              <h2>From a name to a decision in three steps</h2>
            </header>
            <ol className="lp-steps">
              <li>
                <span>01</span>
                <h3>Sign in with GitHub</h3>
                <p>One click, read-only. Your account gets its own 5,000 API requests an hour.</p>
              </li>
              <li>
                <span>02</span>
                <h3>Search a user or a repo</h3>
                <p>Type a username or paste owner/repo. Links and @handles work too.</p>
              </li>
              <li>
                <span>03</span>
                <h3>Act on it</h3>
                <p>Pick an issue, compare options, share a link or export a PDF.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="lp-section lp-section--alt">
          <div className="lp-container lp-split lp-split--center">
            <div>
              <span className="eyebrow">Transparent scoring</span>
              <h2>No black box</h2>
              <p>The developer score is a published formula: raw points are mapped onto a log-scaled 0–100 score so every account is easy to compare, with full point breakdowns underneath.</p>
            </div>
            <div className="lp-formula">
              <code>
                points = stars × {SCORE_WEIGHTS.stars} + forks + followers + original repos × {SCORE_WEIGHTS.originalRepos} · score = 100 × (1 − e^(−log10(1 + points) / 2.2))
              </code>
              <ol>
                {[...TIERS].reverse().map((t) => (
                  <li key={t.id} className={`tier--${t.id}`}>
                    <strong>{t.name}</strong>
                    <span>{Number.isFinite(t.above) ? `> ${t.above} pts (${normalizedScore(t.above + 1)}/100+)` : "0+ pts"}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="lp-section" id="faq">
          <div className="lp-container lp-faq">
            <header className="lp-section__head">
              <span className="eyebrow">FAQ</span>
              <h2>Questions, answered</h2>
            </header>
            <div>
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-cta">
          <div className="lp-container lp-cta__inner">
            <h2>Ready to find your next contribution?</h2>
            <p>Free and open source. Sign in with GitHub and you're in.</p>
            <div className="lp-cta__star">
              <PrimaryCta label="Continue with GitHub" />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

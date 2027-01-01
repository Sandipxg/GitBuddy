import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, FileDown, GitPullRequestArrow, Search } from "lucide-react";
import { PrimaryCta, SiteFooter, SiteNav } from "../components/SiteChrome";
import HeroBoard from "../components/HeroBoard";
import MovingRibbon from "../components/MovingRibbon";
import { BadgesSection, CardSection } from "../components/LandingShowcase";

const RIBBON = "LIVE LEADERBOARD ✦ SWOC SEASON 7 ✦ CHECK YOUR RANK ✦ EARN BADGES ✦ ANALYZE ANY PROFILE ✦ FIND YOUR FIRST PR ✦ ";
import { TOOLS } from "../components/tools";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { onNavClick } from "../lib/navClick";
import { PROGRAMS } from "../lib/programs";
import { buildPath } from "../lib/router";
import { useDocumentTheme } from "../hooks/useDocumentTheme";
import LogoLoop from "../components/reactbits/LogoLoop/LogoLoop";
import SpotlightCard from "../components/reactbits/SpotlightCard/SpotlightCard";
import TiltedCard from "../components/reactbits/TiltedCard/TiltedCard";


const fade = {
  hidden: { opacity: 0, y: 14 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: i * 0.07, ease: [0.2, 0.7, 0.2, 1] as const } }),
};

function RepoBuddySpotlight({ theme }: { theme: "light" | "dark" }) {
  const checks = [
    ["Active", "41 commits in the last 90 days", 25, 25],
    ["Responsive maintainers", "78% of PRs merged, median 2 days", 18, 20],
    ["Beginner issues", "20 unassigned good first issues", 20, 20],
    ["Contributor docs", "README, CONTRIBUTING and a code of conduct", 18, 20],
    ["Healthy community", "214 contributors, 31% from outside", 13, 15],
  ] as const;
  return (
    <div className="lp-buddy-tilt" aria-hidden>
      <TiltedCard
        containerHeight="auto"
        imageWidth="100%"
        imageHeight="auto"
        rotateAmplitude={9}
        scaleOnHover={1.03}
        perspective={950}
        smoothness={0.62}
        parallax={1.4}
        glare={theme === "dark" ? 0.28 : 0.16}
        shadow={0.55}
        radius={28}
        trackWindow
        intro={false}
        showTooltip={false}
        flipOnClick={false}
      >
        <div className="lp-buddy-card">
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
      </TiltedCard>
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
          <MovingRibbon
            className="lp-ribbon"
            id="lp-ribbon-path"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            d="M -160 790 C 200 650, 560 880, 920 700 S 1320 300, 1620 240"
            phrase={RIBBON}
            speed={70}
          />
          {/* Phones: a shorter curve under the board, where the wide one would be cropped away. */}
          <MovingRibbon
            className="lp-ribbon lp-ribbon--mobile"
            id="lp-ribbon-path-m"
            viewBox="0 0 400 200"
            preserveAspectRatio="none"
            d="M -40 150 C 60 100, 150 180, 250 120 S 380 40, 460 60"
            phrase={RIBBON}
            speed={35}
          />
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
              <TiltedCard
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={10}
                scaleOnHover={1.03}
                perspective={950}
                smoothness={0.62}
                parallax={1.4}
                glare={theme === "dark" ? 0.28 : 0.16}
                shadow={0.55}
                radius={28}
                trackWindow
                intro={false}
                showTooltip={false}
                flipOnClick={false}
                displayOverlayContent
                overlayDepth={34}
                overlayContent={
                  <>
                    <p className="lp-note lp-note--board" aria-hidden>
                      updated every 20 seconds
                    </p>
                    <span className="lp-sticker lp-sticker--tape" aria-hidden>
                      SEASON 7
                    </span>
                    <span className="lp-sticker lp-sticker--star" aria-hidden />
                  </>
                }
              >
                <HeroBoard />
              </TiltedCard>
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
              <h2>GitBuddy in 35 seconds</h2>
              <p>Check if a repo is good for a first contribution, find unclaimed beginner issues from SWoC, GSSoC and more, then climb the live leaderboard.</p>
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
                aria-label="GitBuddy launch film, 35 seconds, with voice-over"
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
            <RepoBuddySpotlight theme={theme} />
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

        <BadgesSection />
        <CardSection />
      </main>

      <SiteFooter />
    </div>
  );
}

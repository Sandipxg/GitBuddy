import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, CircleCheck, FileDown, GitPullRequestArrow, Lock, Search, ShieldCheck, Star } from "lucide-react";
import BrandMark from "../components/BrandMark";
import GithubIcon from "../components/GithubIcon";
import ThemeToggle from "../components/ThemeToggle";
import { authClient, signInWithGithub } from "../lib/authClient";
import { TOOLS } from "../components/tools";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { SCORE_WEIGHTS, TIERS } from "../lib/analytics";
import { onNavClick } from "../lib/navClick";
import { PROGRAMS } from "../lib/programs";
import { buildPath, type Route } from "../lib/router";
import { useDocumentTheme } from "../hooks/useDocumentTheme";
import LogoLoop from "../components/reactbits/LogoLoop/LogoLoop";
import RotatingText from "../components/reactbits/RotatingText/RotatingText";
import ShinyText from "../components/reactbits/ShinyText/ShinyText";
import SpotlightCard from "../components/reactbits/SpotlightCard/SpotlightCard";
import StarBorder from "../components/reactbits/StarBorder/StarBorder";
import TiltedCard from "../components/reactbits/TiltedCard/TiltedCard";

// WebGL background: loaded after first paint so it never blocks the page.
const Aurora = lazy(() => import("../components/reactbits/Aurora/Aurora"));

const REPO_URL = "https://github.com/Sandipxg/GitBuddy";
const APP: Route = { name: "home" };
const YEAR = new Date().getFullYear();
const SHINY = { dark: { color: "#a6abcf", shineColor: "#ffffff" }, light: { color: "#565a78", shineColor: "#7c3aed" } };
const AURORA = { dark: ["#5b21b6", "#22d3ee", "#8b5cf6"], light: ["#c4b5fd", "#a5f3fc", "#ddd6fe"] };

/** Deterministic pseudo-random levels for the preview heatmap (mulberry32). */
function heatmap(weeks: number, seed = 7): number[] {
  let t = seed;
  const rand = () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const trend = 0.35 + (Math.floor(i / 7) / weeks) * 0.6;
    const v = rand() * trend;
    return v < 0.18 ? 0 : v < 0.32 ? 1 : v < 0.45 ? 2 : v < 0.58 ? 3 : 4;
  });
}
const WEEKS = 46;
const CELLS = heatmap(WEEKS);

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
    a: "No. There is no database. Your session lives in an encrypted cookie, and results are cached in your browser for a short while so pages load quickly.",
  },
  {
    q: "How is the developer score calculated?",
    a: "Stars, forks, followers and original repositories, each with a published weight. Every analysis shows exactly where the points come from.",
  },
  {
    q: "How does Repo Buddy decide if a repo is beginner friendly?",
    a: "It scores five things out of 100: recent activity, how maintainers handle pull requests, open beginner issues, contributor docs and community health. Archived repos are always flagged.",
  },
];

/** Primary call to action: GitHub sign-in when signed out, the app when signed in. */
function PrimaryCta({ size = "lg", label, github = false }: { size?: "sm" | "lg"; label?: string; github?: boolean }) {
  const { data } = authClient.useSession();
  const signedIn = !!data?.user;
  const cls = `btn ${github ? "btn--github" : "btn--primary"} btn--${size}`;
  if (signedIn) {
    return (
      <a className={cls} href="/app" onClick={onNavClick(APP)}>
        Open the app <ArrowRight size={size === "lg" ? 16 : 14} aria-hidden />
      </a>
    );
  }
  return (
    <button type="button" className={cls} onClick={() => void signInWithGithub("/app")}>
      <GithubIcon size={size === "lg" ? 17 : 14} /> {label ?? "Sign in with GitHub"}
    </button>
  );
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`lp-nav${scrolled ? " is-scrolled" : ""}`}>
      <div className="lp-container lp-nav__inner">
        <a href="/" className="lp-brand">
          <BrandMark />
          <span>
            Git<strong>Buddy</strong>
          </span>
        </a>
        <nav className="lp-nav__links" aria-label="Sections">
          <a href="#demo">Demo</a>
          <a href="#features">Features</a>
          <a href="#repo-buddy">Repo Buddy</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="lp-nav__actions">
          <a className="icon-button lp-nav__gh" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Source on GitHub">
            <GithubIcon />
          </a>
          <ThemeToggle />
          <PrimaryCta size="sm" label="Sign in" />
        </div>
      </div>
    </header>
  );
}

function ProductPreview() {
  return (
    <div className="lp-preview" aria-hidden>
      <div className="lp-preview__chrome">
        <span />
        <span />
        <span />
        <div className="lp-preview__url">
          <Lock size={11} /> gitbuddy/analyze/octocat
        </div>
      </div>
      <div className="lp-preview__body">
        <aside className="lp-preview__side">
          <BrandMark size={22} />
          {TOOLS.map((t, i) => {
            const Icon = t.icon;
            return (
              <span key={t.id} className={i === 0 ? "is-active" : undefined}>
                <Icon size={13} /> {t.title}
              </span>
            );
          })}
        </aside>
        <div className="lp-preview__main">
          <div className="lp-preview__profile">
            <span className="lp-preview__avatar">OC</span>
            <div>
              <strong>The Octocat</strong>
              <span>@octocat · San Francisco</span>
            </div>
            <span className="lp-preview__tier">Rising star</span>
          </div>
          <div className="lp-preview__stats">
            {[
              ["Score", "86"],
              ["Stars", "18.4k"],
              ["Repos", "42"],
              ["Followers", "3.9k"],
            ].map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="lp-preview__panel">
            <span className="lp-preview__label">Contributions · last {WEEKS} weeks</span>
            <div className="lp-heatmap">
              {CELLS.map((l, i) => (
                <i key={i} data-l={l} />
              ))}
            </div>
          </div>
          <div className="lp-preview__row">
            <div className="lp-preview__panel">
              <span className="lp-preview__label">Languages</span>
              <div className="lp-langbar">
                <i style={{ width: "46%", background: "#8b5cf6" }} />
                <i style={{ width: "24%", background: "#22d3ee" }} />
                <i style={{ width: "18%", background: "#f472b6" }} />
                <i style={{ width: "12%", background: "#fbbf24" }} />
              </div>
              <div className="lp-langs">
                <span>TypeScript 46%</span>
                <span>JavaScript 24%</span>
                <span>Go 18%</span>
              </div>
            </div>
            <div className="lp-preview__panel lp-preview__verdict">
              <span className="lp-preview__label">Repo Buddy</span>
              <strong>
                <CircleCheck size={14} /> Great first project
              </strong>
              <span>94 / 100 · 20 open beginner issues</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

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
      <Nav />

      <main id="top">
        <section className="lp-hero">
          <div className="lp-aurora" aria-hidden>
            <Suspense fallback={null}>
              <Aurora colorStops={AURORA[theme]} amplitude={1.1} blend={0.55} speed={0.6} lightMode={theme === "light"} />
            </Suspense>
          </div>
          <div className="lp-grid-bg" aria-hidden />
          <div className="lp-container lp-hero__inner">
            <div className="lp-hero__copy">
              <motion.a
                className="lp-pill"
                href="/contributions"
                onClick={onNavClick({ name: "contributions", username: null })}
                variants={fade}
                initial="hidden"
                animate="visible"
              >
                <span>New</span>
                <ShinyText text="Track your merged PRs and program credits" speed={3} delay={1.5} {...SHINY[theme]} />
                <ArrowRight size={13} aria-hidden />
              </motion.a>
              <motion.h1 variants={fade} initial="hidden" animate="visible" custom={1}>
                Turn public GitHub activity into{" "}
                <RotatingText
                  texts={["clear developer insights.", "your first pull request.", "program credits.", "a stronger CV."]}
                  mainClassName="lp-rotate"
                  effect="slide"
                  animatePresenceMode="wait"
                  rotationInterval={3000}
                  staggerDuration={0.012}
                  splitBy="words"
                />
              </motion.h1>
              <motion.p className="lp-hero__lead" variants={fade} initial="hidden" animate="visible" custom={2}>
                Score GitHub profiles, check whether a repository is worth your first pull request, and find unclaimed beginner
                issues across GSoC, GSSoC, CNCF and Hacktoberfest.
              </motion.p>
              <motion.div className="lp-hero__cta" variants={fade} initial="hidden" animate="visible" custom={3}>
                <PrimaryCta label="Continue with GitHub" github />
                <a className="btn btn--lg" href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  <Star size={16} aria-hidden /> Star on GitHub
                </a>
              </motion.div>
              <motion.ul className="lp-hero__notes" variants={fade} initial="hidden" animate="visible" custom={4}>
                <li>
                  <ShieldCheck size={14} aria-hidden /> Read-only GitHub sign-in
                </li>
                <li>
                  <Lock size={14} aria-hidden /> Nothing stored on a server
                </li>
                <li>
                  <GithubIcon size={14} /> Open source, MIT
                </li>
              </motion.ul>
            </div>
            <motion.div className="lp-hero__visual" variants={fade} initial="hidden" animate="visible" custom={3}>
              <TiltedCard
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={6}
                scaleOnHover={1.02}
                showTooltip={false}
                flipOnClick={false}
                radius={22}
                glare={0.25}
              >
                <ProductPreview />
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
                    spotlightColor="rgba(139, 92, 246, 0.22)"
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
              <p>The developer score is a published formula. Every analysis shows where each point comes from, and comparisons use the same maths.</p>
            </div>
            <div className="lp-formula">
              <code>
                score = stars × {SCORE_WEIGHTS.stars} + forks + followers + original repos × {SCORE_WEIGHTS.originalRepos}
              </code>
              <ol>
                {[...TIERS].reverse().map((t) => (
                  <li key={t.id} className={`tier--${t.id}`}>
                    <strong>{t.name}</strong>
                    <span>{Number.isFinite(t.above) ? `> ${t.above}` : "0+"}</span>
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
            <StarBorder as="div" className="lp-cta__star" color="#a78bfa" theme={theme} radius={14} hover="brighten">
              <PrimaryCta label="Continue with GitHub" />
            </StarBorder>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container lp-footer__inner">
          <div className="lp-footer__brand">
            <a href="/" className="lp-brand">
              <BrandMark />
              <span>
                Git<strong>Buddy</strong>
              </span>
            </a>
            <p>Profile analytics and open-source discovery, built on the GitHub REST API.</p>
          </div>
          <div className="lp-footer__cols">
            <div>
              <strong>Product</strong>
              {TOOLS.map((t) => (
                <a key={t.id} href={buildPath(t.to)} onClick={onNavClick(t.to)}>
                  {t.title}
                </a>
              ))}
            </div>
            <div>
              <strong>Project</strong>
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                Source code
              </a>
              <a href={`${REPO_URL}/issues`} target="_blank" rel="noopener noreferrer">
                Report an issue
              </a>
              <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer">
                Contributing
              </a>
            </div>
          </div>
        </div>
        <div className="lp-container lp-footer__legal">
          <span>© {YEAR} GitBuddy · MIT licence</span>
          <span>Not affiliated with GitHub, Inc.</span>
        </div>
      </footer>
    </div>
  );
}

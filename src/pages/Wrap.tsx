import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bug,
  Calendar,
  Check,
  Crown,
  Download,
  Gift,
  GitMerge,
  Loader2,
  Moon,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Search,
  Telescope,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import AnimatedValue from "../components/AnimatedValue";
import BrandMark from "../components/BrandMark";
import Backdrop, { type DecoKind } from "../components/wrap/Backdrop";
import Buddy, { type BuddySpot } from "../components/wrap/Buddy";
import { FireIcon } from "../components/wrap/Fire";
import ErrorState from "../components/ErrorState";
import SearchBar from "../components/SearchBar";
import ShareButton from "../components/ShareButton";
import Skeleton from "../components/Skeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient } from "../lib/authClient";
import { formatNumber } from "../lib/format";
import { absoluteUrl, navigate } from "../lib/router";
import { WrapMusic } from "../lib/wrapMusic";
import { defaultWrapYear, fetchWrap, MONTHS, WEEKDAYS, type ArchetypeId, type Wrap } from "../lib/wrap";
import { useGithubToken } from "../stores/auth";
import { usePdfCapture } from "../stores/pdfCapture";

const ARCHETYPE_ICONS: Record<ArchetypeId, LucideIcon> = {
  quiet: Moon,
  reviewer: BookOpen,
  explorer: Telescope,
  machine: Zap,
  weekend: Calendar,
  hunter: Bug,
  starter: Rocket,
  builder: Wrench,
};

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

function perDay(w: Wrap): string {
  const elapsed = w.partial ? Math.max(1, w.days.length) : w.daysInYear;
  const rate = w.total / elapsed;
  if (rate >= 1) return `That's about ${rate >= 10 ? Math.round(rate) : rate.toFixed(1)} every single day.`;
  if (rate > 0) return `That's one every ${Math.max(2, Math.round(1 / rate))} days or so.`;
  return "A fresh start is waiting.";
}

/* ---------------------------------------------------------------- pieces */


function Heatmap({ w }: { w: Wrap }) {
  const max = Math.max(1, ...w.days.map((d) => d.count));
  const offset = w.days.length ? new Date(`${w.days[0].date}T00:00:00Z`).getUTCDay() : 0;
  return (
    <div className="wrap-heat" role="img" aria-label={`Contribution calendar for ${w.year}: ${w.activeDays} active days`}>
      {Array.from({ length: offset }, (_, i) => (
        <i key={`pad${i}`} className="wrap-heat__pad" />
      ))}
      {w.days.map((d) => (
        <i
          key={d.date}
          data-l={d.count === 0 ? 0 : Math.min(4, Math.ceil((d.count / max) * 4))}
          data-top={w.busiestDay?.date === d.date ? "" : undefined}
          title={`${dayLabel(d.date)}: ${d.count}`}
        />
      ))}
    </div>
  );
}

function MonthBars({ w }: { w: Wrap }) {
  const max = Math.max(1, ...w.months);
  return (
    <div className="wrap-months" role="img" aria-label={`Busiest month: ${MONTHS[w.busiestMonth]}`}>
      {w.months.map((m, i) => (
        <div key={MONTHS[i]} className={`wrap-months__col${i === w.busiestMonth ? " is-top" : ""}`}>
          <motion.span
            initial={{ height: 0 }}
            animate={{ height: `${Math.max(3, (m / max) * 100)}%` }}
            transition={{ delay: 0.15 + i * 0.04, duration: 0.5, ease: "easeOut" }}
          />
          {i === w.busiestMonth && (
            <b className="wrap-months__crown" aria-hidden>
              <Crown size={16} />
            </b>
          )}
          <small>{MONTHS[i][0]}</small>
        </div>
      ))}
    </div>
  );
}

function Big({ value, label }: { value: number; label: string }) {
  return (
    <div className="wrap-big">
      <strong>
        <AnimatedValue value={formatNumber(value)} />
      </strong>
      <span>{label}</span>
    </div>
  );
}

/** GitBuddy logo and wordmark, on every card (no links). */
function WrapBrand({ size = 22 }: { size?: number }) {
  return (
    <span className="wrap-brand">
      <BrandMark size={size} />
      <b>
        Git<span>Buddy</span>
      </b>
    </span>
  );
}

/* ---------------------------------------------------------------- slides */

interface Slide {
  key: string;
  body: ReactNode;
  deco: DecoKind;
  sticker: string;
  buddy: BuddySpot;
}

type SlideDraft = Omit<Slide, "deco" | "sticker" | "buddy">;

/** Where Bit stands, what it does and says, and the moving background, per slide. */
function slideMeta(key: string, w: Wrap): Pick<Slide, "deco" | "sticker" | "buddy"> {
  const lang = w.languages[0]?.name;
  switch (key) {
    case "intro":
      return { deco: "plain", sticker: `${w.year} wrapped`, buddy: { pose: "wave", x: 74, y: 76, say: `Hey @${w.login}!` } };
    case "quiet":
      return { deco: "plain", sticker: "Rest year", buddy: { pose: "sleep", x: 72, y: 74, say: "Next year's ours." } };
    case "total":
      return { deco: "burst", sticker: "Big number", buddy: { pose: "cheer", x: 72, y: 13, say: `Whoa, ${formatNumber(w.total)}!` } };
    case "calendar":
      return { deco: "plain", sticker: "Showed up", buddy: { pose: "think", x: 74, y: 70, say: w.activeDays >= w.daysInYear / 2 ? "You never stop!" : "Nice rhythm." } };
    case "streak":
      return { deco: "fire", sticker: "On fire", buddy: { pose: "dance", x: 72, y: 13, say: `${w.longestStreak} days on fire!` } };
    case "months":
      return { deco: "plain", sticker: "Peak season", buddy: { pose: "point", x: 72, y: 13, say: `${MONTHS[w.busiestMonth]} was wild!` } };
    case "repos":
      return { deco: "plain", sticker: "Top 3", buddy: { pose: "think", x: 74, y: 72, say: "Good taste." } };
    case "languages":
      return { deco: "plain", sticker: "Favourite", buddy: { pose: "dance", x: 72, y: 13, say: lang ? `${lang} forever!` : "Polyglot!" } };
    case "collab":
      return { deco: "plain", sticker: "Team player", buddy: { pose: "wave", x: 4, y: 72, say: w.externalPrs > 0 ? "Team player!" : "Go say hi!" } };
    case "archetype":
      return { deco: "confetti", sticker: "This is you", buddy: { pose: "cheer", x: 72, y: 72, say: "That's so you!" } };
    default:
      return { deco: "confetti", sticker: "Share it", buddy: { pose: "wave", x: 80, y: 9 } };
  }
}

function buildSlides(w: Wrap, summary: ReactNode, forExport = false, onPlay?: () => void): Slide[] {
  return draftSlides(w, summary, forExport, onPlay).map((d) => ({ ...d, ...slideMeta(d.key, w) }));
}

function draftSlides(w: Wrap, summary: ReactNode, forExport: boolean, onPlay?: () => void): SlideDraft[] {
  const year = w.year;
  const Arch = ARCHETYPE_ICONS[w.archetype.id];
  const slides: SlideDraft[] = [
    {
      key: "intro",
      body: (
        <div className="wrap-center">
          <span className="wrap-avatar-ring">
            <img className="wrap-avatar" src={w.avatarUrl} alt="" width={96} height={96} />
          </span>
          <p className="wrap-kicker">@{w.login}</p>
          <h2 className="wrap-title">
            Your {year}
            <br />
            on GitHub
          </h2>
          <p className="wrap-lead">{w.partial ? "The year so far, " : ""}{forExport ? "wrapped up. Swipe through →" : "wrapped up. Sound on for the full effect."}</p>
          {onPlay && (
            <button
              type="button"
              className="wrap-play"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onPlay();
              }}
            >
              <Play size={18} aria-hidden /> Play my Wrap
            </button>
          )}
        </div>
      ),
    },
  ];
  if (w.total === 0) {
    slides.push({
      key: "quiet",
      body: (
        <div className="wrap-center">
          <Moon size={56} aria-hidden />
          <h2 className="wrap-title">A quiet {year}</h2>
          <p className="wrap-lead">No public contributions this year. Private work only shows if you turn it on in your GitHub profile settings.</p>
        </div>
      ),
    });
  } else {
    slides.push(
      {
        key: "total",
        body: (
          <div className="wrap-center">
            <p className="wrap-kicker">In {year} you made</p>
            <Big value={w.total} label="contributions" />
            <p className="wrap-lead">{perDay(w)}</p>
          </div>
        ),
      },
      {
        key: "calendar",
        body: (
          <div className="wrap-stack">
            <p className="wrap-kicker">You showed up on</p>
            <Big value={w.activeDays} label={`of ${w.partial ? w.days.length : w.daysInYear} days`} />
            <Heatmap w={w} />
            {w.busiestDay && (
              <p className="wrap-lead">
                Your biggest day was <b>{dayLabel(w.busiestDay.date)}</b>, with {formatNumber(w.busiestDay.count)} contributions.
              </p>
            )}
          </div>
        ),
      },
      {
        key: "streak",
        body: (
          <div className="wrap-center">
            <FireIcon size={forExport ? 96 : 124} />
            <p className="wrap-kicker">Longest streak</p>
            <Big value={w.longestStreak} label={w.longestStreak === 1 ? "day in a row" : "days in a row"} />
            <p className="wrap-lead">
              Your favourite day to ship: <b>{WEEKDAYS[w.favoriteWeekday]}</b>.
              {w.weekendShare >= 0.25 ? ` ${Math.round(w.weekendShare * 100)}% of it happened on weekends.` : ""}
            </p>
          </div>
        ),
      },
      {
        key: "months",
        body: (
          <div className="wrap-stack">
            <p className="wrap-kicker">Your busiest month</p>
            <h2 className="wrap-title">{MONTHS[w.busiestMonth]}</h2>
            <MonthBars w={w} />
            <p className="wrap-lead">{formatNumber(w.months[w.busiestMonth])} contributions in one month.</p>
          </div>
        ),
      },
    );
    if (w.topRepos.length > 0) {
      slides.push({
        key: "repos",
        body: (
          <div className="wrap-stack">
            <p className="wrap-kicker">Where your commits went</p>
            <ol className="wrap-list">
              {w.topRepos.map((r, i) => (
                <motion.li key={r.name + i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.15 }}>
                  <span className="wrap-list__n">{i + 1}</span>
                  <span className="wrap-list__name">
                    {r.name}
                    {r.language && (
                      <small>
                        <i style={{ background: r.color ?? "#8b8b99" }} /> {r.language}
                      </small>
                    )}
                  </span>
                  <span className="wrap-list__v">{formatNumber(r.commits)}</span>
                </motion.li>
              ))}
            </ol>
            <p className="wrap-lead">
              Commits to {formatNumber(w.reposContributed)} {w.reposContributed === 1 ? "repository" : "repositories"} in total.
              {w.newRepos > 0 ? ` You started ${w.newRepos} new ${w.newRepos === 1 ? "one" : "ones"}, too.` : ""}
            </p>
          </div>
        ),
      });
    }
    if (w.languages.length > 0) {
      const top = w.languages[0];
      slides.push({
        key: "languages",
        body: (
          <div className="wrap-stack">
            <p className="wrap-kicker">Your language of the year</p>
            <h2 className="wrap-title" style={{ "--lang": top.color } as CSSProperties}>
              <i className="wrap-langdot">
                <i className="wrap-langdot__ring" />
              </i>{" "}
              {top.name}
            </h2>
            <ul className="wrap-langs">
              {w.languages.slice(0, 4).map((l, i) => (
                <li key={l.name}>
                  <span>{l.name}</span>
                  <span className="wrap-langs__bar">
                    <motion.i
                      style={{ background: l.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(2, l.share * 100)}%` }}
                      transition={{ delay: 0.2 + i * 0.1, duration: 0.6 }}
                    />
                  </span>
                  <b>{Math.round(l.share * 100)}%</b>
                </li>
              ))}
            </ul>
          </div>
        ),
      });
    }
    slides.push({
      key: "collab",
      body: (
        <div className="wrap-stack">
          <p className="wrap-kicker">Working with others</p>
          <div className="wrap-grid">
            <div>
              <strong>{formatNumber(w.prs)}</strong>
              <span>pull requests</span>
            </div>
            <div>
              <strong>{formatNumber(w.mergedPrs)}</strong>
              <span>merged</span>
            </div>
            <div>
              <strong>{formatNumber(w.reviews)}</strong>
              <span>reviews</span>
            </div>
            <div>
              <strong>{formatNumber(w.issues)}</strong>
              <span>issues</span>
            </div>
          </div>
          <p className="wrap-lead">
            {w.externalPrs > 0 ? (
              <>
                <GitMerge size={16} aria-hidden /> {formatNumber(w.externalPrs)} of your pull requests went to other people's projects.
              </>
            ) : (
              "Next year: try a pull request to someone else's project. Repo Buddy can find you a good first one."
            )}
          </p>
        </div>
      ),
    });
  }
  slides.push(
    {
      key: "archetype",
      body: (
        <div className="wrap-center">
          <p className="wrap-kicker">Your developer type</p>
          <motion.span className="wrap-badge" initial={{ scale: 0.4, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", delay: 0.2 }}>
            <span className="wrap-beams" aria-hidden />
            <Arch size={48} aria-hidden />
          </motion.span>
          <h2 className="wrap-title">{w.archetype.title}</h2>
          <p className="wrap-lead">{w.archetype.line}</p>
        </div>
      ),
    },
    { key: "summary", body: summary },
  );
  return slides;
}

/* ---------------------------------------------------------------- summary card */

function SummaryCard({ w, cardRef }: { w: Wrap; cardRef: RefObject<HTMLDivElement | null> }) {
  const Arch = ARCHETYPE_ICONS[w.archetype.id];
  const stats: [string, number][] = [
    ["Contributions", w.total],
    ["Active days", w.activeDays],
    ["Longest streak", w.longestStreak],
    ["Pull requests", w.prs],
    ["Reviews", w.reviews],
    ["Repos", w.reposContributed],
  ];
  return (
    <div className="wrap-card" ref={cardRef}>
      <div className="wrap-card__head">
        <img src={w.avatarUrl} alt="" width={56} height={56} crossOrigin="anonymous" />
        <div>
          <strong>{w.name || w.login}</strong>
          <span>@{w.login}</span>
        </div>
        <span className="wrap-card__year">{w.year}</span>
      </div>
      <div className="wrap-card__type">
        <Arch size={22} aria-hidden />
        <span>{w.archetype.title}</span>
      </div>
      <div className="wrap-card__stats">
        {stats.map(([label, v]) => (
          <div key={label}>
            <strong>{formatNumber(v)}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="wrap-card__foot">
        <span>
          {w.languages[0] ? (
            <>
              <i style={{ background: w.languages[0].color }} /> {w.languages[0].name}
            </>
          ) : (
            "GitHub Wrap"
          )}
          {w.total > 0 && ` · busiest in ${MONTHS[w.busiestMonth]}`}
        </span>
        <WrapBrand size={20} />
      </div>
    </div>
  );
}

async function downloadCard(el: HTMLElement | null, name: string) {
  if (!el) throw new Error("nothing to save");
  const { toPng } = await import("html-to-image");
  const url = await toPng(el, { pixelRatio: 2, cacheBust: true });
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

/* ---------------------------------------------------------------- LinkedIn carousel */

/** LinkedIn's carousel size (4:5), rendered at half size and saved at 2x. */
const PAGE_W = 540;
const PAGE_H = 675;

async function saveCarousel(pages: HTMLElement[], filename: string) {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const pdf = new jsPDF({ unit: "px", format: [PAGE_W * 2, PAGE_H * 2], orientation: "portrait", hotfixes: ["px_scaling"] });
  for (let k = 0; k < pages.length; k++) {
    const img = await toJpeg(pages[k], { pixelRatio: 2, quality: 0.92, cacheBust: true, width: PAGE_W, height: PAGE_H });
    if (k > 0) pdf.addPage([PAGE_W * 2, PAGE_H * 2], "portrait");
    pdf.addImage(img, "JPEG", 0, 0, PAGE_W * 2, PAGE_H * 2);
  }
  pdf.save(filename);
}

/** Every slide at carousel size, off screen, captured once into a PDF. */
function CarouselExport({ w, onDone }: { w: Wrap; onDone: (ok: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const dummy = useRef<HTMLDivElement>(null);
  const slides = useMemo(
    () =>
      buildSlides(
        w,
        <div className="wrap-stack">
          <SummaryCard w={w} cardRef={dummy} />
          <p className="wrap-lead">Get yours on GitBuddy: sign in with GitHub.</p>
        </div>,
        true,
      ),
    [w],
  );
  useEffect(() => {
    let live = true;
    const setCapturing = usePdfCapture.getState().setCapturing;
    setCapturing(true);
    // Let the entrance animations settle before capturing.
    const t = window.setTimeout(() => {
      const pages = Array.from(host.current?.querySelectorAll<HTMLElement>(".wrap-export") ?? []);
      saveCarousel(pages, `github-wrap-${w.year}-${w.login}-linkedin.pdf`).then(
        () => live && onDone(true),
        () => live && onDone(false),
      ).finally(() => setCapturing(false));
    }, 1600);
    return () => {
      live = false;
      window.clearTimeout(t);
      setCapturing(false);
    };
  }, [w, onDone]);
  return createPortal(
    <div className="wrap-export-host" ref={host} aria-hidden>
      {slides.map((sl, n) => (
        <div key={sl.key} className={`wrap-story wrap-story--${sl.key} wrap-export`}>
          <div className="wrap-bgwrap">
            <Backdrop kind={sl.deco} sticker={sl.sticker} salt={n + 1} />
          </div>
          <div className="wrap-progress">
            {slides.map((x, m) => (
              <span key={x.key} className={m <= n ? "is-done" : ""} />
            ))}
          </div>
          <div className="wrap-stage">
            <div className="wrap-slide">{sl.body}</div>
          </div>
          <Buddy spot={sl.buddy} animate={false} />
          <div className="wrap-export__foot">
            <WrapBrand />
            <span>
              @{w.login} · GitHub Wrap {w.year} · {n + 1}/{slides.length}
            </span>
          </div>
        </div>
      ))}
    </div>,
    document.body,
  );
}

function LinkedInLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

function SummarySlide({ w, onReplay }: { w: Wrap; onReplay: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const [carousel, setCarousel] = useState<"idle" | "busy" | "ready" | "failed">("idle");
  const onCarouselDone = useCallback((ok: boolean) => setCarousel(ok ? "ready" : "failed"), []);
  const url = absoluteUrl({ name: "wrap", username: w.login, year: w.year });
  const text = `My ${w.year} on GitHub: ${formatNumber(w.total)} contributions, a ${w.longestStreak}-day streak, and I'm "${w.archetype.title}". Get your GitHub Wrap:`;
  return (
    <div className="wrap-stack wrap-stack--summary">
      <SummaryCard w={w} cardRef={ref} />
      <div className="wrap-actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="btn btn--primary"
          disabled={saving === "busy"}
          onClick={() => {
            setSaving("busy");
            downloadCard(ref.current, `github-wrap-${w.year}-${w.login}.png`).then(
              () => setSaving("done"),
              () => setSaving("failed"),
            );
          }}
        >
          {saving === "busy" ? <Loader2 className="spin" size={16} aria-hidden /> : saving === "done" ? <Check size={16} aria-hidden /> : <Download size={16} aria-hidden />}
          {saving === "done" ? "Saved" : "Download"}
        </button>
        <button type="button" className="pdf-export-btn wrap-li" disabled={carousel === "busy"} onClick={() => setCarousel("busy")}>
          {carousel === "busy" ? <Loader2 className="spin" size={16} aria-hidden /> : <LinkedInLogo />}
          {carousel === "busy" ? "Making carousel…" : "LinkedIn carousel"}
        </button>
        <ShareButton url={url} title={`@${w.login}'s ${w.year} GitHub Wrap`} />
        <a className="pdf-export-btn" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
          Post on X
        </a>
        <button type="button" className="pdf-export-btn" onClick={onReplay}>
          <RotateCcw size={15} aria-hidden /> Replay
        </button>
      </div>
      {carousel === "busy" && <CarouselExport w={w} onDone={onCarouselDone} />}
      {carousel === "ready" && (
        <div className="wrap-li-steps" role="status">
          <p>
            <Check size={15} aria-hidden /> Your carousel PDF is downloaded. In the LinkedIn post, choose <b>Add a document</b>, pick the PDF and give it a
            title.
          </p>
          <a
            className="btn btn--sm wrap-li-open"
            href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${text} ${url}`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <LinkedInLogo /> Open LinkedIn
          </a>
        </div>
      )}
      {carousel === "failed" && <p className="wrap-note">Couldn't make the carousel in this browser. Download the card image instead.</p>}
      {saving === "failed" && <p className="wrap-note">Couldn't save the image in this browser. Take a screenshot of the card instead.</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- story player */

/** How long each slide stays before moving on by itself, in ms. */
const SLIDE_MS = 6500;
const HOLD_MS = 180;

function useSoundPref(): [boolean, (v: boolean) => void] {
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem("gitbuddy:wrap-muted") === "1";
    } catch {
      return false;
    }
  });
  const set = useCallback((v: boolean) => {
    setMuted(v);
    try {
      localStorage.setItem("gitbuddy:wrap-muted", v ? "1" : "0");
    } catch {
      /* private mode */
    }
  }, []);
  return [muted, set];
}

function Story({ w }: { w: Wrap }) {
  const [i, setI] = useState(0);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [muted, setMuted] = useSoundPref();
  const [music] = useState(() => new WrapMusic());
  const holdTimer = useRef<number | undefined>(undefined);
  const wasHold = useRef(false);

  const start = useCallback(() => {
    setStarted(true);
    setPaused(false);
    music.setMuted(muted);
    music.start();
  }, [muted, music]);

  const slides = useMemo(
    () => buildSlides(w, <SummarySlide w={w} onReplay={() => setI(0)} />, false, () => {
      start();
      setI(1);
    }),
    [w, start],
  );
  const last = slides.length - 1;
  const go = useCallback(
    (d: number) => {
      if (!started) start();
      setI((cur) => Math.min(last, Math.max(0, cur + d)));
    },
    [last, started, start],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === " " && started) {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    const onVis = () => setHidden(document.hidden);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [go, started]);

  useEffect(() => () => music.stop(), [music]);
  useEffect(() => {
    if (hidden) music.pause();
    else music.resume();
  }, [hidden, music]);
  useEffect(() => music.setMuted(muted), [muted, music]);

  const slide = slides[i];
  const running = started && !paused && !held && !hidden && i < last;

  return (
    <section
      className={`wrap-story wrap-story--${slide.key}`}
      aria-roledescription="story"
      aria-label={`${w.year} GitHub Wrap for @${w.login}`}
    >
      <AnimatePresence initial={false}>
        <motion.div key={slide.key} className="wrap-bgwrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
          <Backdrop kind={slide.deco} sticker={slide.sticker} salt={i + 1} />
        </motion.div>
      </AnimatePresence>
      <div className="wrap-top">
        <div className="wrap-progress" aria-hidden>
          {slides.map((s, n) => (
            <span key={s.key} className={n < i ? "is-done" : n === i ? "is-on" : ""}>
              {n === i && i < last && (
                <i
                  key={`${i}-${started}`}
                  style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: running ? "running" : "paused" }}
                  onAnimationEnd={() => setI((cur) => (cur === n ? Math.min(last, cur + 1) : cur))}
                />
              )}
            </span>
          ))}
        </div>
        <div className="wrap-tools">
          <WrapBrand />
          <span className="wrap-tools__who">
            <img src={w.avatarUrl} alt="" width={20} height={20} /> @{w.login} · {w.year}
          </span>
          {started && i < last && (
            <button type="button" className="wrap-tool" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"}>
              {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
            </button>
          )}
          <button
            type="button"
            className="wrap-tool"
            onClick={() => {
              setMuted(!muted);
              if (muted && !started) start();
            }}
            aria-label={muted ? "Turn music on" : "Mute music"}
          >
            {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
          </button>
        </div>
      </div>
      <div
        className="wrap-stage"
        onPointerDown={() => {
          wasHold.current = false;
          window.clearTimeout(holdTimer.current);
          holdTimer.current = window.setTimeout(() => {
            wasHold.current = true;
            setHeld(true);
          }, HOLD_MS);
        }}
        onPointerUp={(e) => {
          window.clearTimeout(holdTimer.current);
          if (wasHold.current) {
            setHeld(false);
            return;
          }
          if (i === last) return;
          const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
          go(e.clientX - box.left < box.width * 0.3 ? -1 : 1);
        }}
        onPointerLeave={() => {
          window.clearTimeout(holdTimer.current);
          if (wasHold.current) setHeld(false);
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.key}
            className="wrap-slide"
            initial={{ opacity: 0, y: 24, scale: 0.96, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -16, scale: 1.02, filter: "blur(4px)" }}
            transition={{ duration: 0.35 }}
            aria-live="polite"
          >
            {slide.body}
          </motion.div>
        </AnimatePresence>
      </div>
      <Buddy spot={slide.buddy} />
      <div className="wrap-nav">
        <button type="button" className="wrap-nav__btn" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide">
          <ArrowLeft size={18} aria-hidden />
        </button>
        <span className="wrap-nav__count">
          {held ? "Paused" : `${i + 1} / ${slides.length}`}
        </span>
        {i < last ? (
          <>
            <button type="button" className="wrap-nav__skip" onClick={() => setI(last)}>
              Skip to summary
            </button>
            <button type="button" className="wrap-nav__btn wrap-nav__btn--next" onClick={() => go(1)} aria-label="Next slide">
              <ArrowRight size={18} aria-hidden />
            </button>
          </>
        ) : (
          <span />
        )}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- page */

export default function WrapPage({ username, year: yearParam }: { username: string | null; year?: number }) {
  const { data: session } = authClient.useSession();
  const me = (session?.user as { login?: string | null } | undefined)?.login ?? null;
  const login = username ?? me;
  const year = yearParam ?? defaultWrapYear();
  const token = useGithubToken();
  useDocumentTitle(login ? `@${login} · ${year} GitHub Wrap` : "GitHub Wrap");

  const q = useQuery({
    queryKey: ["wrap", login?.toLowerCase(), year, token ? "auth" : "anon"],
    queryFn: ({ signal }) => fetchWrap(login!, year, { token, signal }),
    enabled: !!login && !!token,
    meta: { persist: false },
  });

  // Opening your own wrap saves a small summary, so shared links get a preview image with your numbers.
  const saved = useRef<string | null>(null);
  useEffect(() => {
    const w = q.data;
    if (!w || !token || !me || w.login.toLowerCase() !== me.toLowerCase()) return;
    const key = `${w.login}:${w.year}`;
    if (saved.current === key) return;
    saved.current = key;
    void fetch("/api/wrap", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ year: w.year }),
    }).catch(() => undefined);
  }, [q.data, token, me]);

  const thisYear = new Date().getUTCFullYear();
  const years = [thisYear, thisYear - 1, thisYear - 2].filter((y) => y >= 2008);

  return (
    <div className="dashboard wrap-page">
      <section className="hero hero--compact">
        <span className="eyebrow">
          <Gift size={14} aria-hidden /> GitHub Wrap
        </span>
        <h1>{login ? `@${login}'s ${year}, wrapped` : `Your ${year}, wrapped`}</h1>
        <p>Your year on GitHub as a story: biggest day, longest streak, top repos and languages, and your developer type.</p>
        <div className="wrap-controls">
          <SearchBar key={username ?? ""} initialValue={username ?? ""} onSearch={(u) => navigate({ name: "wrap", username: u, year: yearParam })} />
          <div className="wrap-years" role="group" aria-label="Year">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                className={`chip${y === year ? " chip--accent" : ""}`}
                aria-pressed={y === year}
                onClick={() => navigate({ name: "wrap", username, year: y === defaultWrapYear() ? undefined : y })}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!login ? (
        <p className="wrap-note">
          <Search size={15} aria-hidden /> Enter a GitHub username to see their wrap.
        </p>
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <div className="wrap-loading" role="status" aria-label="Wrapping the year">
          <Skeleton height="100%" />
          <span>
            <Loader2 className="spin" size={18} aria-hidden /> Wrapping {year} for @{login}…
          </span>
        </div>
      ) : (
        <Story key={`${q.data.login}-${q.data.year}`} w={q.data} />
      )}
    </div>
  );
}

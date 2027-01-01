import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  Bug,
  Calendar,
  Check,
  Download,
  Crown,
  Gift,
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
import { FireIcon } from "../components/wrap/Fire";
import { BadgesCard, CollabCard, LanguageCard, ReposCard, TwinCard } from "../components/wrap/WrapCards";
import { fetchBoard, type RankedEntry } from "../lib/leaderboard";
import type { WrapMatch } from "../server/wrapMatch";
import ErrorState from "../components/ErrorState";
import SearchBar from "../components/SearchBar";
import ShareButton from "../components/ShareButton";
import Skeleton from "../components/Skeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { authClient } from "../lib/authClient";
import { formatNumber } from "../lib/format";
import { absoluteUrl, navigate } from "../lib/router";
import { WrapMusic, type Energy } from "../lib/wrapMusic";
import { wrapShareTexts } from "../lib/wrapShare";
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
}

type SlideDraft = Omit<Slide, "deco" | "sticker">;

/** GitBuddy data shown next to the GitHub year: rank and badges, and the nearest match. */
export interface WrapExtras {
  board: { me?: RankedEntry | null; total: number } | null;
  match: WrapMatch | null;
}

/** The moving background and the sticker, per slide. */
function slideMeta(key: string, w: Wrap): Pick<Slide, "deco" | "sticker"> {
  switch (key) {
    case "intro":
      return { deco: "plain", sticker: `${w.year} wrapped` };
    case "quiet":
      return { deco: "plain", sticker: "Rest year" };
    case "total":
      return { deco: "burst", sticker: "Big number" };
    case "calendar":
      return { deco: "plain", sticker: "Showed up" };
    case "streak":
      return { deco: "fire", sticker: "On fire" };
    case "months":
      return { deco: "plain", sticker: "Peak season" };
    case "repos":
      return { deco: "plain", sticker: "Top 3" };
    case "languages":
      return { deco: "plain", sticker: "Favourite" };
    case "collab":
      return { deco: "crowd", sticker: "Team player" };
    case "badges":
      return { deco: "plain", sticker: "On the board" };
    case "twin":
      return { deco: "burst", sticker: "Your twin" };
    case "archetype":
      return { deco: "confetti", sticker: "This is you" };
    default:
      return { deco: "confetti", sticker: "Share it" };
  }
}

function buildSlides(w: Wrap, extras: WrapExtras, summary: ReactNode | null, forExport = false, onPlay?: () => void): Slide[] {
  return draftSlides(w, extras, summary, forExport, onPlay).map((d) => ({ ...d, ...slideMeta(d.key, w) }));
}

function draftSlides(w: Wrap, extras: WrapExtras, summary: ReactNode | null, forExport: boolean, onPlay?: () => void): SlideDraft[] {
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
    if (w.topRepos.length > 0) slides.push({ key: "repos", body: <ReposCard w={w} /> });
    if (w.languages.length > 0) slides.push({ key: "languages", body: <LanguageCard w={w} /> });
    slides.push({ key: "collab", body: <CollabCard w={w} /> });
  }
  if (extras.board) slides.push({ key: "badges", body: <BadgesCard entry={extras.board.me ?? null} total={extras.board.total} login={w.login} /> });
  if (extras.match) slides.push({ key: "twin", body: <TwinCard w={w} match={extras.match} /> });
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
  );
  // The summary only closes the LinkedIn carousel; the story ends on the developer type.
  if (summary) slides.push({ key: "summary", body: summary });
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


/* ---------------------------------------------------------------- LinkedIn carousel */

/** LinkedIn's carousel size (4:5), rendered at half size and saved at 2x. */
const PAGE_W = 540;
const PAGE_H = 675;

async function makeCarousel(pages: HTMLElement[], filename: string): Promise<File> {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const pdf = new jsPDF({ unit: "px", format: [PAGE_W * 2, PAGE_H * 2], orientation: "portrait", hotfixes: ["px_scaling"] });
  for (let k = 0; k < pages.length; k++) {
    const img = await toJpeg(pages[k], { pixelRatio: 2, quality: 0.92, cacheBust: true, width: PAGE_W, height: PAGE_H });
    if (k > 0) pdf.addPage([PAGE_W * 2, PAGE_H * 2], "portrait");
    pdf.addImage(img, "JPEG", 0, 0, PAGE_W * 2, PAGE_H * 2);
  }
  return new File([pdf.output("blob")], filename, { type: "application/pdf" });
}

/** Saves a file through a temporary link. */
function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Copies text; the older copy command is the fallback for in-app browsers. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      ta.remove();
    }
  }
}

/** LinkedIn's official share dialog: posts the Wrap link with its preview card. */
const linkedInShareUrl = (url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

/** Every slide at carousel size, off screen, captured once into a PDF. */
function CarouselExport({ w, extras, onDone }: { w: Wrap; extras: WrapExtras; onDone: (file: File | null) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const dummy = useRef<HTMLDivElement>(null);
  const slides = useMemo(
    () =>
      buildSlides(
        w,
        extras,
        <div className="wrap-stack">
          <SummaryCard w={w} cardRef={dummy} />
          <p className="wrap-lead">Get yours on GitBuddy: sign in with GitHub.</p>
        </div>,
        true,
      ),
    [w, extras],
  );
  useEffect(() => {
    let live = true;
    const setCapturing = usePdfCapture.getState().setCapturing;
    setCapturing(true);
    // Let the entrance animations settle before capturing.
    const t = window.setTimeout(() => {
      const pages = Array.from(host.current?.querySelectorAll<HTMLElement>(".wrap-export") ?? []);
      makeCarousel(pages, `github-wrap-${w.year}-${w.login}-linkedin.pdf`).then(
        (file) => live && onDone(file),
        () => live && onDone(null),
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
        <ExportPage key={sl.key} w={w} slide={sl} n={n} count={slides.length} />
      ))}
    </div>,
    document.body,
  );
}

/** One page of the LinkedIn carousel (540×675, no animation); also the page previews after the story. */
function ExportPage({ w, slide, n, count }: { w: Wrap; slide: Slide; n: number; count: number }) {
  return (
    <div className={`wrap-story wrap-story--${slide.key} wrap-export`}>
      <div className="wrap-bgwrap">
        <Backdrop kind={slide.deco} sticker={slide.sticker} salt={n + 1} />
      </div>
      <div className="wrap-progress">
        {Array.from({ length: count }, (_, m) => (
          <span key={m} className={m <= n ? "is-done" : ""} />
        ))}
      </div>
      <div className="wrap-stage">
        <div className="wrap-slide">{slide.body}</div>
      </div>
      <div className="wrap-export__foot">
        <WrapBrand />
        <span>
          @{w.login} · GitHub Wrap {w.year} · {n + 1}/{count}
        </span>
      </div>
    </div>
  );
}

/** A fanned stack of real pages from the Wrap, so it's clear it is a story of many pages. */
function PagesPreview({ w, extras }: { w: Wrap; extras: WrapExtras }) {
  const slides = useMemo(() => buildSlides(w, extras, null, true), [w, extras]);
  const pick = ["total", "streak", "months", "archetype"]
    .map((k) => slides.findIndex((s) => s.key === k))
    .filter((i) => i >= 0);
  const pages = pick.length >= 3 ? pick : slides.slice(0, 4).map((_, i) => i);
  return (
    <div className="wrap-pages" aria-label={`Preview: ${pages.length} of ${slides.length} pages of the Wrap`} role="img">
      {pages.map((idx, k) => (
        <span key={slides[idx].key} className={`wrap-pages__page wrap-pages__page--${k}`}>
          <ExportPage w={w} slide={slides[idx]} n={idx} count={slides.length} />
        </span>
      ))}
      <span className="wrap-pages__count">
        <b>{slides.length}</b> pages
      </span>
    </div>
  );
}

function LinkedInLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

/** After the story: the Wrap card and every way to share it, on the page. */
function WrapDone({ w, extras, own, onReplay }: { w: Wrap; extras: WrapExtras; own: boolean; onReplay: () => void }) {
  const [carousel, setCarousel] = useState<"idle" | "busy" | "ready" | "failed">("idle");
  const [pdf, setPdf] = useState<File | null>(null);
  const [note, setNote] = useState<ReactNode>(null);
  const url = absoluteUrl({ name: "wrap", username: w.login, year: w.year === defaultWrapYear() ? undefined : w.year });
  const texts = wrapShareTexts(w, url, own);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  const onCarouselDone = useCallback((file: File | null) => {
    setPdf(file);
    setCarousel(file ? "ready" : "failed");
  }, []);
  const canShareFile = !!pdf && typeof navigator.canShare === "function" && navigator.canShare({ files: [pdf] });
  const x = `https://twitter.com/intent/tweet?text=${encodeURIComponent(texts.short)}&url=${encodeURIComponent(url)}`;

  /** Post on LinkedIn: the official share dialog with the Wrap link, and the post text on the clipboard. */
  const postOnLinkedIn = () => {
    window.open(linkedInShareUrl(url), "_blank", "noopener,noreferrer");
    void copyText(texts.long).then((ok) =>
      setNote(
        ok ? (
          <>
            <Check size={15} aria-hidden /> Post text copied. Paste it into the LinkedIn post, the link's preview shows your Wrap.
          </>
        ) : (
          "LinkedIn is open with your Wrap link. Add a few words about your year and post."
        ),
      ),
    );
  };

  /** Carousel, second click: the share sheet with the PDF attached, or LinkedIn plus the downloaded PDF. */
  const shareCarousel = async () => {
    if (!pdf) return;
    if (canShareFile) {
      try {
        await navigator.share({ files: [pdf], title: `My ${w.year} GitHub Wrap`, text: texts.long });
        setNote(
          <>
            <Check size={15} aria-hidden /> Shared. If you picked LinkedIn, your carousel and post text are in the new post.
          </>,
        );
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    downloadFile(pdf);
    window.open(linkedInShareUrl(url), "_blank", "noopener,noreferrer");
    const copied = await copyText(texts.long);
    setNote(
      <>
        <Check size={15} aria-hidden /> LinkedIn is open. {copied ? "Paste the post text (copied), then" : "Then"} click <b>+ More</b> → <b>Add a document</b> and pick{" "}
        <b>{pdf.name}</b> from your downloads.
      </>,
    );
  };

  return (
    <section className="wrap-done" aria-labelledby="wrap-done-title" ref={section}>
      <div className="wrap-done__head">
        <span className="wrap-done__tag">That's a wrap</span>
        <h2 id="wrap-done-title">That was {own ? "your" : `@${w.login}'s`} {w.partial ? `${w.year} so far` : w.year} 🎁</h2>
        <p>Share it with the people who were there, and invite them to see their own year.</p>
      </div>
      <div className="wrap-done__grid">
        <div className="wrap-done__card">
          <PagesPreview w={w} extras={extras} />
          <button type="button" className="pdf-export-btn" onClick={onReplay}>
            <RotateCcw size={15} aria-hidden /> Watch again
          </button>
        </div>
        <div className="wrap-done__share">
          <h3>Share your Wrap</h3>
          <div className="wrap-done__carousel">
            <b>LinkedIn carousel</b>
            <small>Every page of your Wrap as a swipeable post. Step 1 makes the PDF, step 2 shares it.</small>
            {carousel === "ready" && pdf ? (
              <button type="button" className="btn btn--primary wrap-share wrap-share--in" onClick={() => void shareCarousel()}>
                <LinkedInLogo /> {canShareFile ? "Share carousel to LinkedIn" : "Open LinkedIn with the carousel"}
              </button>
            ) : (
              <button type="button" className="btn btn--primary wrap-share wrap-share--in" disabled={carousel === "busy"} onClick={() => setCarousel("busy")}>
                {carousel === "busy" ? <Loader2 className="spin" size={16} aria-hidden /> : <LinkedInLogo />}
                {carousel === "busy" ? "Making your carousel…" : "Make LinkedIn carousel"}
              </button>
            )}
            {carousel === "ready" && <small className="wrap-done__step">Step 2 of 2: your {pdf ? `${Math.round(pdf.size / 1024)} KB` : ""} PDF is ready.</small>}
          </div>
          <div className="wrap-done__buttons">
            <button type="button" className="btn wrap-share" onClick={postOnLinkedIn}>
              <LinkedInLogo /> Post link on LinkedIn
            </button>
            <a className="btn wrap-share" href={x} target="_blank" rel="noopener noreferrer">
              <XLogo /> Post on X
            </a>
            <ShareButton url={url} title={`@${w.login}'s ${w.year} GitHub Wrap`} label="Copy link" />
            {pdf && (
              <button type="button" className="btn wrap-share" onClick={() => downloadFile(pdf)}>
                <Download size={16} aria-hidden /> Download PDF
              </button>
            )}
          </div>
          {carousel === "busy" && <CarouselExport w={w} extras={extras} onDone={onCarouselDone} />}
          {carousel === "failed" && <p className="wrap-done__note">Couldn't make the carousel in this browser. Post the link instead.</p>}
          {note && (
            <p className="wrap-done__note" role="status">
              {note}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function XLogo() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.9 1.2h3.7l-8 9.2 9.4 12.4h-7.4l-5.8-7.6-6.6 7.6H.5l8.6-9.8L0 1.2h7.6l5.2 6.9 6.1-6.9Zm-1.3 19.4h2L6.5 3.3H4.3l13.3 17.3Z" />
    </svg>
  );
}

/* ---------------------------------------------------------------- story player */

/** How full the music is on each slide: calm intro, building middle, full on the big moments. */
const SLIDE_ENERGY: Record<string, Energy> = {
  intro: 0,
  quiet: 1,
  total: 1,
  calendar: 1,
  streak: 3,
  months: 2,
  repos: 2,
  languages: 2,
  collab: 2,
  badges: 3,
  twin: 2,
  archetype: 3,
};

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

function Story({ w, extras, onDone }: { w: Wrap; extras: WrapExtras; onDone: () => void }) {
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
    () => buildSlides(w, extras, null, false, () => {
      start();
      setI(1);
    }),
    [w, extras, start],
  );
  const last = slides.length - 1;
  const go = useCallback(
    (d: number) => {
      if (!started) start();
      // Past the last slide, the story closes and the page shows the sharing options.
      if (d > 0 && i === last) {
        onDone();
        return;
      }
      setI(Math.min(last, Math.max(0, i + d)));
    },
    [i, last, started, start, onDone],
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

  // The music follows the story: more layers on the big slides, a whoosh between slides, a reveal for the developer type.
  const slideKey = slides[i]?.key;
  const firstSlide = useRef(true);
  useEffect(() => {
    if (!slideKey) return;
    music.setEnergy(SLIDE_ENERGY[slideKey] ?? 1);
    if (firstSlide.current) {
      firstSlide.current = false;
      return;
    }
    music.cue(slideKey === "archetype" ? "reveal" : "whoosh");
  }, [slideKey, music]);

  const slide = slides[i];
  const running = started && !paused && !held && !hidden;

  return (
    <section
      className={`wrap-story wrap-story--${slide.key}`}
      aria-roledescription="story"
      aria-label={`${w.year} GitHub Wrap for @${w.login}`}
    >
      {/* One background at a time: the old one unmounts, the new one fades in (CSS). */}
      <div key={slide.key} className="wrap-bgwrap wrap-bgwrap--in">
        <Backdrop kind={slide.deco} sticker={slide.sticker} salt={i + 1} />
      </div>
      <div className="wrap-top">
        <div className="wrap-progress" aria-hidden>
          {slides.map((s, n) => (
            <span key={s.key} className={n < i ? "is-done" : n === i ? "is-on" : ""}>
              {n === i && (
                <i
                  key={`${i}-${started}`}
                  style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: running ? "running" : "paused" }}
                  onAnimationEnd={() => (n === last ? onDone() : setI((cur) => (cur === n ? Math.min(last, cur + 1) : cur)))}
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
          {started && (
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

  // The story, then the page with the card and the sharing options.
  const [done, setDone] = useState(false);
  const [plays, setPlays] = useState(0);
  const [prevKey, setPrevKey] = useState(`${login}-${year}`);
  if (prevKey !== `${login}-${year}`) {
    setPrevKey(`${login}-${year}`);
    setDone(false);
  }

  // GitBuddy data for the extra cards: rank and badges, and the nearest match on the board.
  const boardQ = useQuery({
    queryKey: ["wrap-board", login?.toLowerCase()],
    queryFn: ({ signal }) => fetchBoard(1, login, signal),
    enabled: !!login,
    meta: { persist: false },
    retry: 1,
  });
  const w0 = q.data;
  const matchQ = useQuery({
    queryKey: ["wrap-match", w0?.login.toLowerCase(), w0?.year],
    queryFn: async ({ signal }) => {
      const w = w0!;
      const p = new URLSearchParams({
        match: "1",
        user: w.login,
        c: String(w.total),
        p: String(w.prs),
        r: String(w.reviews),
        s: String(w.longestStreak),
        d: String(w.activeDays),
        o: String(w.reposContributed),
      });
      const res = await fetch(`/api/wrap?${p}`, { signal });
      if (!res.ok) throw new Error("match unavailable");
      return ((await res.json()) as { match: WrapMatch | null }).match;
    },
    enabled: !!w0 && w0.total > 0,
    meta: { persist: false },
    retry: 1,
  });
  const extrasReady = !login || boardQ.isSuccess || boardQ.isError;
  const matchReady = !w0 || w0.total === 0 || matchQ.isSuccess || matchQ.isError;
  const extras = useMemo<WrapExtras>(
    () => ({ board: boardQ.data ?? null, match: matchQ.data ?? null }),
    [boardQ.data, matchQ.data],
  );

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
      ) : !q.data || !extrasReady || !matchReady ? (
        <div className="wrap-loading" role="status" aria-label="Wrapping the year">
          <Skeleton height="100%" />
          <span>
            <Loader2 className="spin" size={18} aria-hidden /> Wrapping {year} for @{login}…
          </span>
        </div>
      ) : (
        done ? (
          <WrapDone
            w={q.data}
            extras={extras}
            own={!!me && q.data.login.toLowerCase() === me.toLowerCase()}
            onReplay={() => {
              setDone(false);
              setPlays((n) => n + 1);
            }}
          />
        ) : (
          <Story key={`${q.data.login}-${q.data.year}-${plays}`} w={q.data} extras={extras} onDone={() => setDone(true)} />
        )
      )}
    </div>
  );
}

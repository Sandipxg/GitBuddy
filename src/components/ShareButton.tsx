import { useEffect, useRef, useState } from "react";

type State = "idle" | "copied" | "manual";

/** Copies text with the Clipboard API, or the older copy command where that is blocked (in-app browsers). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* blocked: try the fallback */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Shares a link: the share sheet on touch devices, otherwise copies it. When
 * neither works (some in-app browsers block both), the link is shown selected
 * so it can be copied by hand. Something always happens on click.
 */
export default function ShareButton({ url, title, label = "Share" }: { url: string; title: string; label?: string }) {
  const [state, setState] = useState<State>("idle");
  const timer = useRef<number | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (state === "manual") input.current?.select();
  }, [state]);

  const share = async () => {
    if (navigator.share && window.matchMedia?.("(pointer: coarse)").matches) {
      try {
        await navigator.share({ url, title });
        return;
      } catch (e) {
        // Cancelled by the person: do nothing. Any other failure: fall back to copying.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    if (await copyText(url)) {
      setState("copied");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState("idle"), 2000);
    } else {
      setState("manual");
    }
  };

  return (
    <span className="share-wrap">
      <button type="button" className="pdf-export-btn pdf-export-btn--share" onClick={() => void share()} title="Copy a shareable link">
        <svg className="pdf-export-btn__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {state === "copied" ? (
            <polyline points="20 6 9 17 4 12" />
          ) : (
            <>
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </>
          )}
        </svg>
        <span className="pdf-export-btn__label" aria-live="polite">
          {state === "copied" ? "Link copied" : label}
        </span>
      </button>
      {state === "manual" && (
        <span className="share-manual" role="group" aria-label="Share link">
          <label>
            <span>Copy this link</span>
            <input ref={input} readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <button type="button" className="share-manual__close" onClick={() => setState("idle")} aria-label="Close">
            ×
          </button>
        </span>
      )}
    </span>
  );
}

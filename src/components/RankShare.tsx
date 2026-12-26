import { useId, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { rankShareLinks } from "../lib/leaderboard";

export default function RankShare({ login }: { login: string }) {
  const links = rankShareLinks(login);
  const actionsId = useId();
  const [expanded, setExpanded] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">("idle");

  const share = async () => {
    // Match the existing ShareButton's mobile detection; an unsupported or
    // failing native sheet leaves the ordinary options available.
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ url: links.url, title: links.title });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setExpanded((open) => !open);
    setCopyStatus("idle");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(links.url);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("unavailable");
    }
  };

  return (
    <div className="lb-share">
      <button type="button" className="btn btn--sm" aria-expanded={expanded} aria-controls={actionsId} onClick={() => void share()}>
        <Share2 size={15} aria-hidden /> Share my rank
      </button>
      <div id={actionsId} className="lb-share__actions" hidden={!expanded}>
        <a className="btn btn--sm" href={links.x} target="_blank" rel="noopener noreferrer">Share on X</a>
        <a className="btn btn--sm" href={links.linkedin} target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
        <button type="button" className="btn btn--sm" onClick={() => void copy()}>
          {copyStatus === "copied" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          {copyStatus === "copied" ? "Copied" : "Copy link"}
        </button>
        <span className="sr-only" role="status">{copyStatus === "copied" ? "Rank link copied." : ""}</span>
        {copyStatus === "unavailable" && (
          <label className="lb-share__fallback">
            Clipboard unavailable. Copy this link manually:
            <input value={links.url} readOnly onFocus={(event) => event.currentTarget.select()} />
          </label>
        )}
      </div>
    </div>
  );
}

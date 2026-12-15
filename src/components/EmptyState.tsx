import type { LucideIcon } from "lucide-react";
import { onNavClick } from "../lib/navClick";
import { buildPath, type Route } from "../lib/router";

interface Props {
  icon: LucideIcon;
  title: string;
  text: string;
  examples?: { label: string; to: Route }[];
  /** Short list of what the page shows once a search runs. */
  points?: string[];
}

/** Shown on a tool page before anything has been searched. */
export default function EmptyState({ icon: Icon, title, text, examples = [], points = [] }: Props) {
  return (
    <section className="empty-state">
      <span className="empty-state__icon" aria-hidden>
        <Icon size={22} strokeWidth={1.7} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {examples.length > 0 && (
        <div className="empty-state__examples">
          <span>Try</span>
          {examples.map((e) => (
            <a key={e.label} className="chip" href={buildPath(e.to)} onClick={onNavClick(e.to)}>
              {e.label}
            </a>
          ))}
        </div>
      )}
      {points.length > 0 && (
        <ul className="empty-state__points">
          {points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

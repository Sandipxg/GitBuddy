import { useCallback, useEffect, useRef, useState } from "react";

/**
 * State for the badge dialog, opened from a trigger button. `Modal` gives focus back to the
 * trigger; when a refresh has removed it, this moves focus to its replacement instead.
 * Triggers are found again by their `data-trigger` key, in order of preference.
 */
export function useBadgeDialog<T>() {
  const [target, setTarget] = useState<T | null>(null);
  const opener = useRef<{ el: HTMLElement; keys: string[] } | null>(null);

  const open = useCallback((next: T, el: HTMLElement, ...fallbackKeys: string[]) => {
    // Safari doesn't focus a button on click, and Modal restores whatever has focus now.
    el.focus();
    opener.current = { el, keys: [el.dataset.trigger ?? "", ...fallbackKeys] };
    setTarget(() => next);
  }, []);
  const close = useCallback(() => setTarget(null), []);

  useEffect(() => {
    if (target !== null || !opener.current) return;
    const { el, keys } = opener.current;
    opener.current = null;
    if (el.isConnected) return;
    const triggers = Array.from(document.querySelectorAll<HTMLElement>("[data-trigger]"));
    let next = keys.map((key) => triggers.find((t) => t.dataset.trigger === key)).find(Boolean);
    if (!next) {
      next = document.querySelector<HTMLElement>("main") ?? undefined;
      next?.setAttribute("tabindex", "-1");
    }
    next?.focus();
  }, [target]);

  return { target, setTarget, open, close };
}

/** Focuses and scrolls to a badge in the guide, waiting for the Docs page to load if needed. */
export function revealBadge(anchor: string, framesLeft = 120): void {
  requestAnimationFrame(() => {
    const el = document.getElementById(anchor);
    if (!el) {
      if (framesLeft > 0) revealBadge(anchor, framesLeft - 1);
      return;
    }
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "center" });
  });
}

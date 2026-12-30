import type { MouseEvent } from "react";
import { navigate, type Route } from "./router";

/**
 * Click handler for links that keep a real href: a plain left click navigates
 * in-app, while modified clicks (new tab, new window) use the browser default.
 */
export function onNavClick(to: Route, after?: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
    after?.();
  };
}

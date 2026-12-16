import { useSyncExternalStore } from "react";
import type { Theme } from "./useTheme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function read(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** The theme currently applied to <html>, updated whenever it changes. */
export function useDocumentTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "dark");
}

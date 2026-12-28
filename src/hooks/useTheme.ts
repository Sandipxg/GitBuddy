import { useState, useCallback, useLayoutEffect } from "react";

const STORAGE_KEY = "gpa-theme";

function readTheme(): Theme {
  if (typeof window === "undefined") return "light";
  // The playful theme is light first: dark only when the user chose it.
  return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
}

export type Theme = "light" | "dark";

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function useTheme() {
  const [theme, setThemeState] = useState(readTheme);

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    if (next !== "light" && next !== "dark") return;
    localStorage.setItem(STORAGE_KEY, next);
    setThemeState(next);
    applyTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((t) => {
      const next: Theme = t === "dark" ? "light" : "dark";
      localStorage.setItem(STORAGE_KEY, next);
      applyTheme(next);
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}

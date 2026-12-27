import { create } from "zustand";

const STORAGE_KEY = "gpa-theme";
export type Theme = "light" | "dark";

function storedTheme() {
  const value = localStorage.getItem(STORAGE_KEY);
  return value === "light" || value === "dark" ? value : null;
}

interface ThemeState {
  theme: Theme;
  setTheme: (next: Theme) => void;
  toggleTheme: () => void;
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: "dark",
  setTheme(next) {
    if (next !== "light" && next !== "dark") return;
    localStorage.setItem(STORAGE_KEY, next);
    set({ theme: next });
  },
  toggleTheme() {
    get().setTheme(get().theme === "dark" ? "light" : "dark");
  },
}));

/** Run before React mounts so the first paint uses the selected theme. */
export function initializeTheme() {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const sync = () => {
    useTheme.setState({ theme: storedTheme() ?? (system.matches ? "dark" : "light") });
  };
  const unsubscribe = useTheme.subscribe(({ theme }) => {
    document.documentElement.dataset.theme = theme;
  });
  sync();
  system.addEventListener("change", sync);
  return () => {
    unsubscribe();
    system.removeEventListener("change", sync);
  };
}

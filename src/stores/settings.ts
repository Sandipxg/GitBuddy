import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RateLimitInfo } from "../lib/types";

interface SettingsState {
  /** Optional GitHub personal access token, stored only in this browser. */
  token: string;
  setToken: (token: string) => void;
  clearToken: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      token: "",
      setToken: (token) => set({ token: token.trim() }),
      clearToken: () => set({ token: "" }),
    }),
    { name: "gpa-settings", version: 1 },
  ),
);

interface RateLimitState {
  rateLimit: RateLimitInfo | null;
  setRateLimit: (info: RateLimitInfo) => void;
}

/** Latest rate-limit headers seen from GitHub (not persisted). */
export const useRateLimit = create<RateLimitState>()((set) => ({
  rateLimit: null,
  setRateLimit: (rateLimit) => set({ rateLimit }),
}));

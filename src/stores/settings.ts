import { create } from "zustand";
import type { RateLimitInfo } from "../lib/types";

interface RateLimitState {
  rateLimit: RateLimitInfo | null;
  setRateLimit: (info: RateLimitInfo) => void;
}

/** Latest rate-limit headers seen from GitHub (not persisted). */
export const useRateLimit = create<RateLimitState>()((set) => ({
  rateLimit: null,
  setRateLimit: (rateLimit) => set({ rateLimit }),
}));

/** Personal access tokens were stored here before sign-in existed; remove any left behind. */
export function removeLegacyToken() {
  try {
    localStorage.removeItem("gpa-settings");
  } catch {
    /* storage unavailable */
  }
}

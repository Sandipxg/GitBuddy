import { create } from "zustand";

interface AuthState {
  /** GitHub OAuth access token from sign-in. Kept in memory only, never persisted. */
  token: string | null;
  /** Development only: continue without sign-in when the auth server isn't configured. */
  devBypass: boolean;
  setToken: (token: string | null) => void;
  enableDevBypass: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  devBypass: false,
  setToken: (token) => set({ token }),
  enableDevBypass: () => set({ devBypass: true }),
}));

/** The signed-in user's GitHub token ("" before sign-in), for API calls. */
export const useGithubToken = () => useAuthStore((s) => s.token ?? "");

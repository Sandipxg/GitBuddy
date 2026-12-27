import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authClient } from "../lib/authClient";
import type { Watch } from "../lib/watchlist";

interface WatchState {
  accounts: Record<string, Watch[]>;
  toggle: (account: string, fullName: string) => void;
  visit: (account: string, fullName: string) => void;
}

const empty: Watch[] = [];
const matches = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const useWatches = create<WatchState>()(
  persist(
    (set) => ({
      accounts: {},
      toggle: (account, fullName) => set(({ accounts }) => {
        const current = accounts[account] ?? empty;
        const next = current.some((w) => matches(w.fullName, fullName))
          ? current.filter((w) => !matches(w.fullName, fullName))
          : [...current, { fullName, since: Date.now() }];
        return { accounts: { ...accounts, [account]: next } };
      }),
      visit: (account, fullName) => set((state) => {
        const current = state.accounts[account];
        if (!current?.some((w) => matches(w.fullName, fullName))) return state;
        const next = current.map((w) => matches(w.fullName, fullName) ? { ...w, since: Date.now() } : w);
        return { accounts: { ...state.accounts, [account]: next } };
      }),
    }),
    { name: "gitbuddy-watchlist" },
  ),
);

export function useWatchlist() {
  const account = authClient.useSession().data?.user.id ?? "local";
  const watches = useWatches((s) => s.accounts[account] ?? empty);
  const toggle = useWatches((s) => s.toggle);
  return { account, watches, toggle };
}

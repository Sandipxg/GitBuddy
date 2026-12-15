import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface RecentProfile {
  login: string;
  avatarUrl: string;
  name: string | null;
  viewedAt: number;
}

export interface RecentComparison {
  first: string;
  second: string;
  viewedAt: number;
}

export interface RecentRepo {
  fullName: string;
  avatarUrl: string;
  viewedAt: number;
}

const MAX = 8;

interface RecentsState {
  profiles: RecentProfile[];
  comparisons: RecentComparison[];
  repos: RecentRepo[];
  addProfile: (p: Omit<RecentProfile, "viewedAt">) => void;
  addComparison: (first: string, second: string) => void;
  addRepo: (r: Omit<RecentRepo, "viewedAt">) => void;
  removeRepo: (fullName: string) => void;
  remove: (login: string) => void;
  clear: () => void;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const useRecents = create<RecentsState>()(
  persist(
    (set) => ({
      profiles: [],
      comparisons: [],
      repos: [],
      addProfile: (p) =>
        set((s) => ({
          profiles: [{ ...p, viewedAt: Date.now() }, ...s.profiles.filter((x) => !same(x.login, p.login))].slice(0, MAX),
        })),
      addComparison: (first, second) =>
        set((s) => ({
          comparisons: [
            { first, second, viewedAt: Date.now() },
            ...s.comparisons.filter((c) => !(same(c.first, first) && same(c.second, second))),
          ].slice(0, MAX),
        })),
      addRepo: (r) =>
        set((s) => ({
          repos: [{ ...r, viewedAt: Date.now() }, ...s.repos.filter((x) => !same(x.fullName, r.fullName))].slice(0, MAX),
        })),
      removeRepo: (fullName) => set((s) => ({ repos: s.repos.filter((x) => !same(x.fullName, fullName)) })),
      remove: (login) => set((s) => ({ profiles: s.profiles.filter((x) => !same(x.login, login)) })),
      clear: () => set({ profiles: [], comparisons: [], repos: [] }),
    }),
    {
      name: "gpa-recents",
      version: 2,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<RecentsState>;
        return (version < 2 ? { ...state, repos: [] } : state) as RecentsState;
      },
    },
  ),
);

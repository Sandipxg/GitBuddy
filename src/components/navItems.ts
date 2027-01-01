/**
 * Central definition of navigation items used by both AppShell (sidebar rail)
 * and CommandPalette (tools list).  Kept in its own file so neither component
 * file mixes a data export with a component export (required by react-refresh).
 */
import {
  Award,
  BookOpenCheck,
  GitCompareArrows,
  Gift,
  House,
  Scale,
  Sparkles,
  IdCard,
  UserRoundSearch,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "../lib/router";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  to: Route;
  match: Route["name"][];
}

/** Rail groups used by the sidebar and the command palette tools list. */
export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Home",
    items: [
      { label: "Home",             icon: House,  to: { name: "home" },                          match: ["home"] },
      { label: "My Profile",       icon: IdCard, to: { name: "me" },                            match: ["me"] },
      { label: "My contributions", icon: Award,  to: { name: "contributions", username: null }, match: ["contributions"] },
      { label: "GitHub Wrap",      icon: Gift,   to: { name: "wrap", username: null },          match: ["wrap"] },
    ],
  },
  {
    title: "Profiles",
    items: [
      { label: "Analyze profile",  icon: UserRoundSearch, to: { name: "analyze",      username: null },             match: ["analyze"] },
      { label: "Compare profiles", icon: Scale,           to: { name: "compare",      first: null, second: null },  match: ["compare"] },
    ],
  },
  {
    title: "Open source",
    items: [
      { label: "Repo Buddy",    icon: Sparkles,         to: { name: "repo",        owner: null, repo: null },       match: ["repo"] },
      { label: "Compare repos", icon: GitCompareArrows, to: { name: "repoCompare", first: null, second: null },     match: ["repoCompare"] },
      { label: "Programs",      icon: BookOpenCheck,    to: { name: "programs",    id: null,    org: null },        match: ["programs"] },
    ],
  },
];

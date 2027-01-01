import { Award, BookOpenCheck, Gift, GitCompareArrows, Scale, Sparkles, UserRoundSearch, type LucideIcon } from "lucide-react";
import type { Route } from "../lib/router";

export interface Tool {
  id: string;
  title: string;
  text: string;
  icon: LucideIcon;
  to: Route;
  /** CSS colour for the icon tile. */
  tone: string;
}

/** The app's tools, shared by the app home and the landing page. */
export const TOOLS: Tool[] = [
  {
    id: "wrap",
    title: "GitHub Wrap",
    text: "Your year on GitHub as a story: biggest day, longest streak, top repos and languages, and your developer type.",
    icon: Gift,
    to: { name: "wrap", username: null },
    tone: "var(--brand)",
  },
  {
    id: "analyze",
    title: "Analyze a profile",
    text: "Developer score, languages, activity timeline and a repository health audit for any public account.",
    icon: UserRoundSearch,
    to: { name: "analyze", username: null },
    tone: "var(--brand)",
  },
  {
    id: "compare",
    title: "Compare profiles",
    text: "Two developers across ten metrics, with a winner per metric and one scoreboard.",
    icon: Scale,
    to: { name: "compare", first: null, second: null },
    tone: "var(--blue)",
  },
  {
    id: "repo",
    title: "Repo Buddy",
    text: "Activity, maintainers and beginner issues for any repository, with a clear verdict for first-time contributors.",
    icon: Sparkles,
    to: { name: "repo", owner: null, repo: null },
    tone: "var(--purple)",
  },
  {
    id: "repoCompare",
    title: "Compare repositories",
    text: "Two Repo Buddy reports side by side and a recommendation on where to contribute first.",
    icon: GitCompareArrows,
    to: { name: "repoCompare", first: null, second: null },
    tone: "var(--teal)",
  },
  {
    id: "programs",
    title: "Programs & orgs",
    text: "Unclaimed beginner issues from SWoC, GSoC, GSSoC, CNCF, Hacktoberfest and any GitHub organization.",
    icon: BookOpenCheck,
    to: { name: "programs", id: null, org: null },
    tone: "var(--amber)",
  },
  {
    id: "contributions",
    title: "My contributions",
    text: "Merged pull requests to other people's projects and the programs they count toward, ready for a CV.",
    icon: Award,
    to: { name: "contributions", username: null },
    tone: "var(--pink)",
  },
];

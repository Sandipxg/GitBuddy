/**
 * Filters for open-issue searches on program / organization pages.
 * Everything is expressed as GitHub search qualifiers, so filtering happens
 * server-side and the result count stays accurate.
 */

export type Difficulty = "any" | "easy" | "medium" | "hard";
export type IssueSort = "created" | "updated" | "comments";

export interface IssueFilters {
  difficulty: Difficulty;
  /** Only issues opened within this many days (0 = any age). */
  maxAgeDays: number;
  /** Only issues with at most this many comments (-1 = any). */
  maxComments: number;
  /** Hide issues that already have a linked pull request. */
  noLinkedPr: boolean;
  sort: IssueSort;
}

export const DEFAULT_ISSUE_FILTERS: IssueFilters = {
  difficulty: "any",
  maxAgeDays: 0,
  maxComments: -1,
  noLinkedPr: false,
  sort: "created",
};

/** Label spellings projects use per difficulty (GitHub search OR syntax). */
export const DIFFICULTY_LABELS: Record<Exclude<Difficulty, "any">, string> = {
  easy: '"good first issue","good-first-issue","first-timers-only",beginner,easy,"level1","level:beginner","difficulty: easy","difficulty/easy"',
  medium: '"help wanted",intermediate,medium,"level2","level:intermediate","difficulty: medium","difficulty/medium"',
  hard: 'hard,advanced,"level3","level:advanced","difficulty: hard","difficulty/hard"',
};

const DIFFICULTY_RE: [Exclude<Difficulty, "any">, RegExp][] = [
  ["easy", /good[\s_-]*first|first[\s_-]*timer|beginner|\beasy\b|level[\s:_-]*1\b|starter/i],
  ["hard", /\bhard\b|advanced|level[\s:_-]*3\b/i],
  ["medium", /intermediate|\bmedium\b|level[\s:_-]*2\b|help[\s_-]*wanted/i],
];

export interface IssuePreset {
  id: string;
  label: string;
  hint: string;
  filters: IssueFilters;
}

export const ISSUE_PRESETS: IssuePreset[] = [
  {
    id: "fresh-easy",
    label: "✨ Fresh, unclaimed & easy",
    hint: "Easy label, opened in the last 30 days, at most 2 comments, no linked PR",
    filters: { difficulty: "easy", maxAgeDays: 30, maxComments: 2, noLinkedPr: true, sort: "created" },
  },
  {
    id: "untouched",
    label: "🌱 Nobody has replied",
    hint: "No comments yet and no linked PR",
    filters: { difficulty: "any", maxAgeDays: 0, maxComments: 0, noLinkedPr: true, sort: "created" },
  },
  {
    id: "step-up",
    label: "🧗 Ready for more",
    hint: "Medium difficulty, opened in the last 90 days, no linked PR",
    filters: { difficulty: "medium", maxAgeDays: 90, maxComments: -1, noLinkedPr: true, sort: "updated" },
  },
];

const DAY = 24 * 3600 * 1000;

/** Extra search qualifiers for the filters (appended to the program's issue query). */
export function issueFilterQualifiers(f: IssueFilters, now = Date.now()): string {
  const parts: string[] = [];
  if (f.difficulty !== "any") parts.push(`label:${DIFFICULTY_LABELS[f.difficulty]}`);
  if (f.maxAgeDays > 0) parts.push(`created:>=${new Date(now - f.maxAgeDays * DAY).toISOString().slice(0, 10)}`);
  if (f.maxComments === 0) parts.push("comments:0");
  else if (f.maxComments > 0) parts.push(`comments:<=${f.maxComments}`);
  if (f.noLinkedPr) parts.push("-linked:pr");
  return parts.join(" ");
}

/** Search API sort parameters. "comments" means fewest comments first. */
export function issueSortParams(sort: IssueSort): { sort: IssueSort; order: "asc" | "desc" } {
  return { sort, order: sort === "comments" ? "asc" : "desc" };
}

/** Difficulty implied by an issue's labels, if any. */
export function difficultyOf(labels: string[]): Exclude<Difficulty, "any"> | null {
  for (const [level, re] of DIFFICULTY_RE) if (labels.some((l) => re.test(l))) return level;
  return null;
}

export const sameFilters = (a: IssueFilters, b: IssueFilters) =>
  a.difficulty === b.difficulty &&
  a.maxAgeDays === b.maxAgeDays &&
  a.maxComments === b.maxComments &&
  a.noLinkedPr === b.noLinkedPr &&
  a.sort === b.sort;

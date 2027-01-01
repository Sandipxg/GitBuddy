import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { defaultRangeExtractor, useWindowVirtualizer, type Range } from "@tanstack/react-virtual";
import { usePdfCapture } from "../stores/pdfCapture";
import RepoCard from "./RepoCard";
import type { GitHubRepo } from "../lib/types";

/** Rows rendered past each edge of the window, so a quick flick doesn't outrun rendering. */
const OVERSCAN = 5;
/** Rows come and go in groups this big. One at a time means a new layout for every row that scrolls by. */
const STEP = 4;
/** Height guess for rows that haven't been rendered yet. The real height replaces it. */
const ROW_HEIGHT = 170;
/**
 * Rows at the top that always stay: the ones on screen when "Show more" opens the list, and
 * the one that gets focus then. With very large text the height guess alone would miss them.
 */
const TOP_ROWS = 7;

const neverScroll = () => false;

/**
 * The repository grid for long lists: only the rows near the window are in the DOM, and
 * spacers stand in for the rest. Rows stay in the normal flow of the grid, so the CSS
 * still decides columns, gaps and heights.
 */
export default function VirtualRepoGrid({ repos }: { repos: GitHubRepo[] }) {
  const gridRef = useRef<HTMLDivElement>(null);
  // Read from the CSS once the grid is on the page; no columns means not known yet.
  const [columns, setColumns] = useState(0);
  const [gap, setGap] = useState(0);
  const [top, setTop] = useState(0);
  const [focused, setFocused] = useState(-1);
  const [printing, setPrinting] = useState(false);
  const capturing = usePdfCapture((s) => s.capturing);
  const renderAll = capturing || printing;

  // The body changes size with the window and with anything that loads above the grid.
  useLayoutEffect(() => {
    const read = () => {
      const grid = gridRef.current;
      if (!grid) return;
      const style = getComputedStyle(grid);
      setColumns(style.gridTemplateColumns.split(" ").length);
      setGap(parseFloat(style.rowGap) || 0);
      setTop(Math.round(grid.getBoundingClientRect().top + window.scrollY));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  // The browser prints what is in the DOM when "beforeprint" returns.
  useEffect(() => {
    const start = () => flushSync(() => setPrinting(true));
    const end = () => setPrinting(false);
    window.addEventListener("beforeprint", start);
    window.addEventListener("afterprint", end);
    return () => {
      window.removeEventListener("beforeprint", start);
      window.removeEventListener("afterprint", end);
    };
  }, []);

  const focusedRow = Math.floor(focused / columns);
  const virtualizer = useWindowVirtualizer<HTMLElement>({
    count: columns && Math.ceil(repos.length / columns),
    estimateSize: () => ROW_HEIGHT,
    measureElement: (card) => card.getBoundingClientRect().height,
    overscan: OVERSCAN,
    gap,
    scrollMargin: top,
    getItemKey: useCallback((row: number) => repos[row * columns].id, [repos, columns]),
    // Tab only reaches cards that are in the DOM, so these rows always are: the one with
    // focus, its neighbours, and both ends of the list for entering it from outside.
    rangeExtractor: useCallback(
      (range: Range) => {
        if (renderAll) return Array.from({ length: range.count }, (_, row) => row);
        const kept = [...Array(TOP_ROWS).keys(), focusedRow - 1, focusedRow, focusedRow + 1, range.count - 1].filter(
          (row) => row >= 0 && row < range.count,
        );
        const startIndex = Math.floor(range.startIndex / STEP) * STEP;
        const endIndex = Math.ceil((range.endIndex + 1) / STEP) * STEP - 1;
        const near = defaultRangeExtractor({ ...range, startIndex, endIndex });
        return [...new Set([...kept, ...near])].sort((a, b) => a - b);
      },
      [focusedRow, renderAll],
    ),
  });
  // Browsers keep rows in the flow still when one above turns out taller than the guess.
  // The virtualizer would do it with scrollTo, which cuts off the smooth "Back to top".
  // eslint-disable-next-line react-hooks/immutability -- a setting of the instance, not an option
  virtualizer.shouldAdjustScrollPositionOnItemSizeChange = neverScroll;

  const rows = virtualizer.getVirtualItems();
  return (
    <div
      ref={gridRef}
      className="repo-list"
      style={columns ? undefined : { height: repos.length * ROW_HEIGHT }}
      onFocus={(e) => setFocused(Number(e.target.closest("article")?.getAttribute("aria-posinset")) - 1)}
    >
      {rows.flatMap((row, i) => {
        const first = row.index * columns;
        const cards = repos.slice(first, first + columns).map((repo, column) => (
          <RepoCard
            key={repo.id}
            repo={repo}
            ref={column === 0 ? virtualizer.measureElement : undefined}
            data-index={row.index}
            aria-posinset={first + column + 1}
            aria-setsize={repos.length}
          />
        ));
        const skipped = i === 0 ? 0 : row.start - rows[i - 1].end - 2 * gap;
        return skipped > 0 ? [<div key={`skipped-${row.index}`} className="repo-spacer" style={{ height: skipped }} />, ...cards] : cards;
      })}
    </div>
  );
}

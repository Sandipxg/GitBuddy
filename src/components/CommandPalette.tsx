import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { navigate } from "../lib/router";
import { buildPaletteItems, type PaletteItem } from "../lib/palette";
import { useRecents } from "../stores/recents";
import { NAV } from "./navItems";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// CommandPalette
// ---------------------------------------------------------------------------

/**
 * Keyboard-driven command palette.
 *
 * Opened by AppShell on Ctrl/⌘ K.  Closed by Escape, backdrop click, or
 * selecting an item.  Implements the ARIA combobox pattern so screen readers
 * announce the highlighted option as the user arrows through the list.
 */
export default function CommandPalette({ onClose }: Props) {
  const uid = useId();
  const listboxId = `${uid}-listbox`;
  const itemId = (i: number) => `${uid}-item-${i}`;

  // ---- state ---------------------------------------------------------------
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  // ---- refs ----------------------------------------------------------------
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const listRef  = useRef<HTMLUListElement>(null);

  // ---- recents -------------------------------------------------------------
  const profiles    = useRecents((s) => s.profiles);
  const comparisons = useRecents((s) => s.comparisons);
  const repos       = useRecents((s) => s.repos);

  const items = buildPaletteItems(query, { profiles, comparisons, repos }, NAV);
  const gotoItem = items[0]?.kind === "goto" ? items[0] : null;
  const toolItems = items.filter((item) => item.kind === "tool");
  const recentItems = items.filter((item) => item.kind === "recent");
  const activeIndex = items.length === 0 ? -1 : Math.min(active, items.length - 1);

  // ---- focus management ----------------------------------------------------
  // On mount: move focus into the input.
  // On unmount: restore focus to whatever had it before the palette opened.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, []);

  // ---- scroll active item into view ----------------------------------------
  useEffect(() => {
    if (activeIndex < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[id="${uid}-item-${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, uid]);

  // ---- navigate to an item -------------------------------------------------
  function pick(item: PaletteItem) {
    navigate(item.to);
    onClose();
  }

  // ---- keyboard handler ----------------------------------------------------
  function handleKey(e: React.KeyboardEvent) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((activeIndex + 1) % Math.max(items.length, 1));
        break;

      case "ArrowUp":
        e.preventDefault();
        setActive((activeIndex - 1 + Math.max(items.length, 1)) % Math.max(items.length, 1));
        break;

      case "Enter":
        e.preventDefault();
        if (activeIndex >= 0) pick(items[activeIndex]);
        break;

      case "Escape":
        e.preventDefault();
        onClose();
        break;

      case "Tab": {
        // Trap focus: cycle between the input and the close button only.
        const focusable = [inputRef.current, closeRef.current].filter(Boolean) as HTMLElement[];
        const first = focusable[0];
        const last  = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) { e.preventDefault(); last.focus(); }
        } else {
          if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
        }
        break;
      }
    }
  }

  // ---- render --------------------------------------------------------------
  return (
    /*
     * Backdrop — clicking outside the card closes the palette.
     * onMouseDown is used (not onClick) so a click that starts on the
     * backdrop but ends inside the card doesn't close it.
     */
    <div
      className="modal-backdrop"
      onMouseDown={onClose}
      // Allow Escape to bubble up to the keydown handler on the card.
    >
      {/* Card — stop the backdrop's mousedown from reaching here */}
      <div
        className="modal cmd-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={handleKey}
      >
        {/* ---- Input row ------------------------------------------------- */}
        <div className="cmd-palette__input-row">
          <Search size={16} className="cmd-palette__search-icon" aria-hidden />
          <input
            ref={inputRef}
            className="cmd-palette__input"
            role="combobox"
            aria-label="Search commands and pages"
            aria-expanded={items.length > 0}
            aria-controls={listboxId}
            aria-activedescendant={activeIndex >= 0 ? itemId(activeIndex) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Search commands, profiles, repos…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
          />
          <button
            ref={closeRef}
            type="button"
            className="cmd-palette__esc-hint"
            aria-label="Close command palette"
            onClick={onClose}
          >
            Esc
          </button>
        </div>

        {/* ---- Results --------------------------------------------------- */}
        <ul
          ref={listRef}
          id={listboxId}
          className="cmd-palette__list"
          role="listbox"
          aria-label="Suggestions"
        >
          {/* "Go to…" section */}
          {gotoItem && (
            <li role="presentation" className="cmd-palette__section-label">Go to</li>
          )}
          {gotoItem && (
            <PaletteRow
              item={gotoItem}
              index={0}
              active={activeIndex === 0}
              id={itemId(0)}
              onPick={pick}
              onHover={setActive}
            />
          )}

          {/* Tools section */}
          {toolItems.length > 0 && (
            <li role="presentation" className="cmd-palette__section-label">Tools</li>
          )}
          {toolItems.map((item, i) => {
            const index = (gotoItem ? 1 : 0) + i;
            return (
              <PaletteRow
                key={item.label}
                item={item}
                index={index}
                active={activeIndex === index}
                id={itemId(index)}
                onPick={pick}
                onHover={setActive}
              />
            );
          })}

          {/* Recents section */}
          {recentItems.length > 0 && (
            <li role="presentation" className="cmd-palette__section-label">Recent</li>
          )}
          {recentItems.map((item, i) => {
            const index = (gotoItem ? 1 : 0) + toolItems.length + i;
            return (
              <PaletteRow
                key={item.label + i}
                item={item}
                index={index}
                active={activeIndex === index}
                id={itemId(index)}
                onPick={pick}
                onHover={setActive}
              />
            );
          })}

        </ul>
        {items.length === 0 && (
          <p className="cmd-palette__empty" role="status">
            No results for &ldquo;{query}&rdquo;
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PaletteRow — a single result item
// ---------------------------------------------------------------------------

interface RowProps {
  item: PaletteItem;
  index: number;
  active: boolean;
  id: string;
  onPick: (item: PaletteItem) => void;
  onHover: (index: number) => void;
}

function PaletteRow({ item, index, active, id, onPick, onHover }: RowProps) {
  const Icon = item.icon;
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      className={`cmd-palette__item${active ? " is-active" : ""}`}
      // mousedown keeps keyboard focus on the input while still triggering pick.
      onMouseDown={(e) => { e.preventDefault(); onPick(item); }}
      onMouseEnter={() => onHover(index)}
    >
      <span className="cmd-palette__item-icon">
        <Icon size={15} strokeWidth={1.8} aria-hidden />
      </span>
      <span className="cmd-palette__item-label">{item.label}</span>
      {item.sublabel && (
        <span className="cmd-palette__item-sublabel">{item.sublabel}</span>
      )}
    </li>
  );
}

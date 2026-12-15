import { useEffect, useRef, useState } from "react";
import { normalizeUsername } from "../lib/github";

interface Props {
  initialValue?: string;
  onSearch: (username: string) => void;
  autoFocus?: boolean;
}

/** Username search. Accepts usernames, @handles or profile URLs. Press "/" anywhere to focus. */
export default function SearchBar({ initialValue = "", onSearch, autoFocus = false }: Props) {
  const [value, setValue] = useState(initialValue);
  const [touched, setTouched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== "/" || target.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const login = normalizeUsername(value);
  const showError = touched && value.trim() !== "" && !login;

  return (
    <form
      className="search-form"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (login) onSearch(login);
      }}
    >
      <div className="search-field">
        <svg className="search-field__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          ref={inputRef}
          aria-label="GitHub username"
          aria-invalid={showError || undefined}
          aria-describedby={showError ? "search-error" : undefined}
          placeholder="GitHub username or profile URL"
          value={value}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => {
            setValue(e.target.value);
            setTouched(false);
          }}
        />
        <kbd className="search-field__kbd" aria-hidden>
          /
        </kbd>
      </div>
      <button type="submit" disabled={!value.trim()}>
        Analyze
      </button>
      {showError && (
        <p id="search-error" className="search-error" role="alert">
          That doesn't look like a GitHub username.
        </p>
      )}
    </form>
  );
}

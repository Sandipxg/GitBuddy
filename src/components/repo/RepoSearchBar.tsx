import { useEffect, useRef, useState } from "react";
import { parseRepoRef } from "../../lib/github";

interface Props {
  initialValue?: string;
  onSearch: (owner: string, repo: string) => void;
  autoFocus?: boolean;
}

/** Repository search: accepts "owner/repo" or any github.com repository URL. "/" focuses it. */
export default function RepoSearchBar({ initialValue = "", onSearch, autoFocus = false }: Props) {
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

  const ref = parseRepoRef(value);
  const showError = touched && value.trim() !== "" && !ref;

  return (
    <form
      className="search-form"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (ref) onSearch(ref.owner, ref.repo);
      }}
    >
      <div className="search-field">
        <svg className="search-field__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v16H6.5A2.5 2.5 0 0 0 4 20.5z" />
          <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
        </svg>
        <input
          ref={inputRef}
          aria-label="GitHub repository"
          aria-invalid={showError || undefined}
          aria-describedby={showError ? "repo-search-error" : undefined}
          placeholder="owner/repo or repository URL"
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
        Check repo
      </button>
      {showError && (
        <p id="repo-search-error" className="search-error" role="alert">
          Use the form owner/repo, for example facebook/react.
        </p>
      )}
    </form>
  );
}

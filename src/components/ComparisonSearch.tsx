import { useState, type FormEvent } from "react";
import { normalizeUsername } from "../lib/github";

interface Props {
  initialFirst?: string;
  initialSecond?: string;
  onSearch: (values: { first: string; second: string }) => void;
  /** Turns raw input into a canonical value, or null when invalid (defaults to GitHub usernames). */
  parse?: (input: string) => string | null;
  labels?: [string, string];
  placeholders?: [string, string];
  submitLabel?: string;
  /** Message for an invalid value; `{value}` is replaced with the input. */
  invalidMessage?: string;
  sameMessage?: string;
}

/** Two-input search used by the profile comparison and the repo comparison. */
export default function ComparisonSearch({
  initialFirst = "",
  initialSecond = "",
  onSearch,
  parse = normalizeUsername,
  labels = ["Developer 1", "Developer 2"],
  placeholders = ["e.g. gaearon", "e.g. sindresorhus"],
  submitLabel = "Compare profiles",
  invalidMessage = `"{value}" doesn't look like a GitHub username.`,
  sameMessage = "Pick two different developers to compare.",
}: Props) {
  const [username1, setUsername1] = useState(initialFirst);
  const [username2, setUsername2] = useState(initialSecond);
  const [error, setError] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const first = parse(username1);
    const second = parse(username2);
    if (!first || !second) {
      setError(invalidMessage.replace("{value}", !first ? username1 : username2));
      return;
    }
    if (first.toLowerCase() === second.toLowerCase()) {
      setError(sameMessage);
      return;
    }
    setError("");
    onSearch({ first, second });
  };

  return (
    <form className="comparison-search" onSubmit={handleSubmit}>
      <div className="comparison-inputs">
        <div className="input-group">
          <label htmlFor="user1">{labels[0]}</label>
          <input
            id="user1"
            type="text"
            placeholder={placeholders[0]}
            value={username1}
            onChange={(e) => setUsername1(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>

        <button
          type="button"
          className="swap-button"
          onClick={() => {
            setUsername1(username2);
            setUsername2(username1);
          }}
          title="Swap"
          aria-label="Swap the two values"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        </button>

        <div className="input-group">
          <label htmlFor="user2">{labels[1]}</label>
          <input
            id="user2"
            type="text"
            placeholder={placeholders[1]}
            value={username2}
            onChange={(e) => setUsername2(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>

        <button type="submit" className="search-button" disabled={!username1.trim() || !username2.trim()}>
          <span>{submitLabel}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {error && (
        <p className="search-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

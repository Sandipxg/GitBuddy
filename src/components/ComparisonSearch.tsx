import { useState, type FormEvent } from "react";
import { normalizeUsername } from "../lib/github";

interface Props {
  initialFirst?: string;
  initialSecond?: string;
  onSearch: (usernames: { first: string; second: string }) => void;
}

export default function ComparisonSearch({ initialFirst = "", initialSecond = "", onSearch }: Props) {
  const [username1, setUsername1] = useState(initialFirst);
  const [username2, setUsername2] = useState(initialSecond);
  const [error, setError] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const first = normalizeUsername(username1);
    const second = normalizeUsername(username2);
    if (!first || !second) {
      setError(`"${!first ? username1 : username2}" doesn't look like a GitHub username.`);
      return;
    }
    if (first.toLowerCase() === second.toLowerCase()) {
      setError("Pick two different developers to compare.");
      return;
    }
    setError("");
    onSearch({ first, second });
  };

  return (
    <form className="comparison-search" onSubmit={handleSubmit}>
      <div className="comparison-inputs">
        <div className="input-group">
          <label htmlFor="user1">Developer 1</label>
          <input
            id="user1"
            type="text"
            placeholder="e.g. gaearon"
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
          title="Swap usernames"
          aria-label="Swap usernames"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        </button>

        <div className="input-group">
          <label htmlFor="user2">Developer 2</label>
          <input
            id="user2"
            type="text"
            placeholder="e.g. sindresorhus"
            value={username2}
            onChange={(e) => setUsername2(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>
      </div>

      {error && (
        <p className="search-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="search-button" disabled={!username1.trim() || !username2.trim()}>
        <span>Compare Profiles</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </form>
  );
}

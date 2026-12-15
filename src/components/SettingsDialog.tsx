import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Modal from "./Modal";
import { useSettings } from "../stores/settings";
import { useRecents } from "../stores/recents";
import { fetchRateLimit, describeError } from "../lib/github";

const TOKEN_URL =
  "https://github.com/settings/personal-access-tokens/new?name=GitHub+Profile+Analyzer&description=Read-only+public+data";

export default function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const token = useSettings((s) => s.token);
  const setToken = useSettings((s) => s.setToken);
  const clearToken = useSettings((s) => s.clearToken);
  const clearRecents = useRecents((s) => s.clear);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(token);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const save = async () => {
    const value = draft.trim();
    if (!value) {
      clearToken();
      setStatus({ kind: "ok", text: "Token removed. Using anonymous access (60 requests/hour)." });
      return;
    }
    setChecking(true);
    setStatus(null);
    try {
      const info = await fetchRateLimit({ token: value });
      setToken(value);
      setStatus({ kind: "ok", text: `Token saved. ${info.remaining.toLocaleString()} of ${info.limit.toLocaleString()} requests left this hour.` });
    } catch (err) {
      setStatus({ kind: "error", text: describeError(err) });
    } finally {
      setChecking(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      description="Everything here stays in this browser."
      footer={
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Done
        </button>
      }
    >
      <section className="settings-section">
        <label htmlFor="gh-token" className="settings-label">
          GitHub access token <span className="settings-optional">optional</span>
        </label>
        <p className="settings-help">
          Without a token GitHub allows 60 requests per hour (one analysis uses 2–6). A token raises that to 5,000.
          A fine-grained token with <strong>no permissions</strong> is enough —{" "}
          <a href={TOKEN_URL} target="_blank" rel="noreferrer">
            create one on GitHub
          </a>
          .
        </p>
        <form
          className="settings-token-row"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <input
            id="gh-token"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="github_pat_…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="btn btn--primary" disabled={checking}>
            {checking ? "Checking…" : "Save"}
          </button>
          {token && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                clearToken();
                setDraft("");
                setStatus({ kind: "ok", text: "Token removed." });
              }}
            >
              Remove
            </button>
          )}
        </form>
        {status && (
          <p className={`settings-status settings-status--${status.kind}`} role="status">
            {status.text}
          </p>
        )}
        <p className="settings-help settings-help--muted">
          The token is stored in localStorage and only ever sent to api.github.com.
        </p>
      </section>

      <section className="settings-section">
        <span className="settings-label">Data</span>
        <div className="settings-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              queryClient.clear();
              setStatus({ kind: "ok", text: "Cached profiles cleared." });
            }}
          >
            Clear cached profiles
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              clearRecents();
              setStatus({ kind: "ok", text: "Recent searches cleared." });
            }}
          >
            Clear recent searches
          </button>
        </div>
      </section>
    </Modal>
  );
}

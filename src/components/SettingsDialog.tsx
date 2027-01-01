import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import Modal from "./Modal";
import { useRecents } from "../stores/recents";
import { useRateLimit } from "../stores/settings";
import { authClient, signOut } from "../lib/authClient";
import { formatRelative } from "../lib/format";
import { navigate } from "../lib/router";
import { clearValidatorCache } from "../lib/validatorCache";

export default function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = authClient.useSession();
  const rateLimit = useRateLimit((s) => s.rateLimit);
  const clearRecents = useRecents((s) => s.clear);
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<string | null>(null);
  const user = data?.user;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      description="Your account and the data kept in this browser."
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Done
        </button>
      }
    >
      {user && (
        <section className="settings-section">
          <span className="settings-label">Account</span>
          <div className="settings-account">
            {user.image && <img src={user.image} alt="" width={40} height={40} referrerPolicy="no-referrer" />}
            <div>
              <strong>{user.name || user.login}</strong>
              <span>{user.login ? `@${user.login} · ` : ""}signed in with GitHub</span>
            </div>
            <button
              type="button"
              className="btn btn--sm"
              onClick={async () => {
                onClose();
                await signOut();
                navigate({ name: "landing" });
              }}
            >
              <LogOut size={14} aria-hidden /> Sign out
            </button>
          </div>
          <p className="settings-help settings-help--muted">
            The app can read your public profile and email only. Revoke access any time in{" "}
            <a href="https://github.com/settings/applications" target="_blank" rel="noreferrer">
              GitHub → Settings → Applications
            </a>
            .
          </p>
        </section>
      )}

      {rateLimit && (
        <section className="settings-section">
          <span className="settings-label">GitHub API</span>
          <p className="settings-help">
            {rateLimit.remaining.toLocaleString()} of {rateLimit.limit.toLocaleString()} requests left this hour, resets{" "}
            {formatRelative(rateLimit.resetAt)}.
          </p>
        </section>
      )}

      <section className="settings-section">
        <span className="settings-label">Data in this browser</span>
        <div className="settings-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "github-token" });
              clearValidatorCache();
              setStatus("Cached results cleared.");
            }}
          >
            Clear cached results
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              clearRecents();
              setStatus("Recent searches cleared.");
            }}
          >
            Clear recent searches
          </button>
        </div>
        {status && (
          <p className="settings-status settings-status--ok" role="status">
            {status}
          </p>
        )}
      </section>
    </Modal>
  );
}

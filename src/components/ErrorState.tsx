import { describeError, GitHubApiError } from "../lib/github";
import { formatRelative } from "../lib/format";

interface Props {
  error: unknown;
  onRetry?: () => void;
  /** Disable the retry button (e.g. while a rate-limit cooldown is active). */
  retryDisabled?: boolean;
  /** What was being loaded, for the not-found / invalid titles. */
  subject?: "user" | "repository" | "search";
}

export default function ErrorState({ error, onRetry, retryDisabled = false, subject = "user" }: Props) {
  const noun = subject === "repository" ? "Repository" : subject === "search" ? "Results" : "User";
  const kind = error instanceof GitHubApiError ? error.kind : "unknown";
  const resetAt = error instanceof GitHubApiError ? error.rateLimit?.resetAt : undefined;
  const message = describeError(error);
  const title =
    kind === "not_found"
      ? `${noun} not found`
      : kind === "rate_limited"
        ? "Rate limit reached"
        : kind === "invalid"
          ? subject === "repository" ? "Invalid repository" : subject === "search" ? "GitHub couldn't run this search" : "Invalid username"
          : kind === "unauthorized"
            ? "Sign-in expired"
            : kind === "network"
              ? "Connection problem"
              : "Something went wrong";

  return (
    <div className={`error-message error-message--${kind}`} role="alert">
      <strong className="error-message__title">{title}</strong>
      <p>{message}</p>
      {kind === "rate_limited" && resetAt && !/resets in/i.test(message) && (
        <p className="error-message__hint">Limit resets {formatRelative(resetAt)}.</p>
      )}
      {onRetry && kind !== "not_found" && kind !== "invalid" && (
        <button type="button" className="error-message__retry" onClick={onRetry} disabled={retryDisabled}>
          Try again
        </button>
      )}
    </div>
  );
}

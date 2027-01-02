import { useEffect } from "react";
import { fetchRateLimit } from "../lib/github";
import { formatRelative } from "../lib/format";
import { useRateLimit } from "../stores/settings";
import { useGithubToken } from "../stores/auth";

/** Small pill showing how many GitHub API requests are left this hour. */
export default function RateLimitIndicator({ onClick, showLabel = false }: { onClick?: () => void; showLabel?: boolean }) {
  const rateLimit = useRateLimit((s) => s.rateLimit);
  const setRateLimit = useRateLimit((s) => s.setRateLimit);
  const token = useGithubToken();

  useEffect(() => {
    const controller = new AbortController();
    fetchRateLimit({ token, signal: controller.signal })
      .then(setRateLimit)
      .catch(() => {
        /* the indicator is best-effort */
      });
    return () => controller.abort();
  }, [token, setRateLimit]);

  if (!rateLimit) return null;
  const ratio = rateLimit.limit ? rateLimit.remaining / rateLimit.limit : 0;
  const level = ratio <= 0.1 ? "low" : ratio <= 0.35 ? "mid" : "ok";

  return (
    <button
      type="button"
      className={`rate-pill rate-pill--${level}`}
      onClick={onClick}
      title={`${rateLimit.remaining} of ${rateLimit.limit} GitHub API requests left · resets ${formatRelative(rateLimit.resetAt)}`}
      aria-label={`${rateLimit.remaining} of ${rateLimit.limit} API requests left`}
    >
      <span className="rate-pill__dot" aria-hidden />
      {showLabel && <span className="rate-pill__label">API requests left:</span>}
      {rateLimit.remaining.toLocaleString()}
      <span className="rate-pill__limit">/{rateLimit.limit.toLocaleString()}</span>
    </button>
  );
}

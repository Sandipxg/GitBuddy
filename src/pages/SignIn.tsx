import { lazy, Suspense, useState } from "react";
import { AlertTriangle, Check, Loader2, ShieldCheck } from "lucide-react";
import BrandMark from "../components/BrandMark";
import GithubIcon from "../components/GithubIcon";
import ThemeToggle from "../components/ThemeToggle";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { signInWithGithub } from "../lib/authClient";
import { onNavClick } from "../lib/navClick";
import { safeNextPath } from "../lib/router";
import { sharedTarget } from "../lib/shareTarget";
import { useDocumentTheme } from "../hooks/useDocumentTheme";

const Aurora = lazy(() => import("../components/reactbits/Aurora/Aurora"));
const AURORA = { dark: ["#b83a0c", "#2449e0", "#ff5a1f"], light: ["#ffc2a6", "#c3cdff", "#ffe0d2"] };
import { useAuthStore } from "../stores/auth";

const ERRORS: Record<string, string> = {
  access_denied: "Sign-in was cancelled on GitHub. Try again when you're ready.",
  state_mismatch: "That sign-in link expired. Please try again.",
  please_restart_the_process: "That sign-in link expired. Please try again.",
};

interface Props {
  /** Where to return after signing in (a path in this app). Defaults to ?next= or /app. */
  next?: string;
  /** The server has no sign-in configured (or no auth API). */
  unavailable?: boolean;
  /** A problem to show above the button, e.g. a failed token request. */
  problem?: string | null;
}

export default function SignIn({ next, unavailable = false, problem = null }: Props) {
  useDocumentTitle("Sign in");
  const params = new URLSearchParams(window.location.search);
  const target = next ?? safeNextPath(params.get("next"));
  const errorCode = params.get("error");
  // Opened from a shared link: say what's behind the sign-in, so it doesn't look like a dead end.
  const shared = sharedTarget(target);
  const theme = useDocumentTheme();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const enableDevBypass = useAuthStore((s) => s.enableDevBypass);

  const message = failure ?? problem ?? (errorCode ? (ERRORS[errorCode] ?? "Sign-in didn't complete. Please try again.") : null);

  const start = async () => {
    setBusy(true);
    setFailure(null);
    const { error } = await signInWithGithub(target);
    // On success the browser is already on its way to GitHub.
    if (error) {
      setBusy(false);
      setFailure(error.message ?? "Couldn't start sign-in. Please try again.");
    }
  };

  return (
    <div className="signin">
      <div className="signin__aurora" aria-hidden>
        <Suspense fallback={null}>
          <Aurora colorStops={AURORA[theme]} amplitude={1} blend={0.6} speed={0.5} lightMode={theme === "light"} />
        </Suspense>
      </div>
      <header className="signin__top">
        <a href="/" className="lp-brand" onClick={onNavClick({ name: "landing" })}>
          <BrandMark />
          <span>
            Git<strong>Buddy</strong>
          </span>
        </a>
        <ThemeToggle />
      </header>

      <main className="signin__main" id="main">
        <div className="signin__card">
          {shared ? (
            <div className="signin__shared">
              <span className="signin__avatars" aria-hidden>
                {shared.accounts.map((a) => (
                  <img key={a} src={`https://github.com/${encodeURIComponent(a)}.png?size=96`} alt="" width={48} height={48} referrerPolicy="no-referrer" />
                ))}
              </span>
              <p>
                Someone shared <strong>{shared.label}</strong> with you.
              </p>
            </div>
          ) : (
            <BrandMark size={44} />
          )}
          <h1>{shared ? "Sign in to see it" : "Sign in to continue"}</h1>
          <p className="signin__lead">
            {shared
              ? "One click with GitHub and it opens right away. Signing in gives you your own GitHub API allowance, so the analysis loads fast."
              : "Use your GitHub account to analyze profiles, check repositories and find issues to work on."}
          </p>

          {unavailable ? (
            <div className="signin__notice" role="alert">
              <AlertTriangle size={16} aria-hidden />
              <div>
                <strong>Sign-in isn't set up on this deployment yet</strong>
                <p>
                  The site owner needs to add a GitHub OAuth app (<code>GITHUB_CLIENT_ID</code>, <code>GITHUB_CLIENT_SECRET</code>) and{" "}
                  <code>BETTER_AUTH_SECRET</code> to the server environment. See <code>docs/Setup.md</code>.
                </p>
              </div>
            </div>
          ) : (
            <>
              {message && (
                <p className="signin__error" role="alert">
                  <AlertTriangle size={15} aria-hidden /> {message}
                </p>
              )}
              <button type="button" className="btn btn--lg signin__github" onClick={start} disabled={busy}>
                {busy ? <Loader2 size={18} className="spin" aria-hidden /> : <GithubIcon size={18} />}
                {busy ? "Redirecting to GitHub…" : "Continue with GitHub"}
              </button>
            </>
          )}

          {unavailable && import.meta.env.DEV && (
            <button type="button" className="btn signin__dev" onClick={enableDevBypass}>
              Continue without signing in (development only)
            </button>
          )}

          <ul className="signin__points">
            <li>
              <ShieldCheck size={15} aria-hidden /> Read-only: your public profile and email. No access to your repositories.
            </li>
            <li>
              <Check size={15} aria-hidden /> Your own GitHub API allowance: 5,000 requests an hour instead of 60.
            </li>
            <li>
              <Check size={15} aria-hidden /> No database. Your session lives in an encrypted cookie.
            </li>
          </ul>
        </div>
        <p className="signin__legal">
          By continuing you agree to GitHub's terms for third-party apps. You can revoke access any time in GitHub → Settings → Applications.
        </p>
      </main>
    </div>
  );
}

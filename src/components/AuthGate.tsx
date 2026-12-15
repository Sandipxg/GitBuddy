import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import BrandMark from "./BrandMark";
import SignIn from "../pages/SignIn";
import { AUTH_UNAVAILABLE_STATUSES, authClient } from "../lib/authClient";
import { useAuthStore } from "../stores/auth";

function AuthLoading() {
  return (
    <div className="auth-loading" role="status" aria-live="polite">
      <BrandMark size={40} />
      <Loader2 size={18} className="spin" aria-hidden />
      <span className="sr-only">Checking your session…</span>
    </div>
  );
}

/**
 * Everything except the landing and sign-in pages needs a GitHub sign-in.
 * Children render only once the session and its GitHub token are ready, so
 * every API call is made with the user's own token.
 */
export default function AuthGate({ children }: { children: ReactNode }) {
  const session = authClient.useSession();
  const user = session.data && typeof session.data === "object" ? session.data.user : null;
  const devBypass = useAuthStore((s) => s.devBypass);
  const storedToken = useAuthStore((s) => s.token);
  const setToken = useAuthStore((s) => s.setToken);

  const token = useQuery({
    queryKey: ["github-token", user?.id],
    enabled: !!user,
    staleTime: 30 * 60 * 1000,
    retry: 1,
    meta: { persist: false },
    queryFn: async () => {
      const { data, error } = await authClient.getAccessToken({ useAccountCookie: true });
      if (error || !data?.accessToken) throw new Error(error?.message ?? "No GitHub access token");
      return data.accessToken;
    },
  });

  useEffect(() => {
    if (token.data) setToken(token.data);
  }, [token.data, setToken]);

  if (devBypass) return children;
  if (session.isPending) return <AuthLoading />;
  if (session.error) {
    return AUTH_UNAVAILABLE_STATUSES.has(session.error.status) ? (
      <SignIn unavailable next={currentPath()} />
    ) : (
      <SignIn problem="We couldn't check your session. Please try again." next={currentPath()} />
    );
  }
  if (!user) return <SignIn next={currentPath()} />;
  if (token.isError) return <SignIn problem="Your GitHub access has expired. Please sign in again." next={currentPath()} />;
  if (!token.data || storedToken !== token.data) return <AuthLoading />;
  return children;
}

const currentPath = () => window.location.pathname + window.location.search;

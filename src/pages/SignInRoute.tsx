import { useEffect } from "react";
import SignIn from "./SignIn";
import { authClient } from "../lib/authClient";
import { navigate, safeNextPath } from "../lib/router";

/** /signin: already signed in → go where ?next= points; otherwise show the sign-in page. */
export default function SignInRoute() {
  const { data, isPending, error } = authClient.useSession();
  const signedIn = !!data?.user;

  useEffect(() => {
    if (signedIn) navigate(safeNextPath(new URLSearchParams(window.location.search).get("next")), { replace: true });
  }, [signedIn]);

  if (isPending || signedIn) return null;
  return <SignIn unavailable={!!error && (error.status === 404 || error.status === 503)} />;
}

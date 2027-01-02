import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { clearValidatorCache } from "./validatorCache";

/** Better Auth client for the /api/auth Vercel function (same origin). */
export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [inferAdditionalFields({ user: { login: { type: "string", required: false } } })],
});

export type AuthUser = NonNullable<ReturnType<typeof authClient.useSession>["data"]>["user"];

/** Starts the GitHub OAuth flow and comes back to `callbackURL` (a path in this app). */
export function signInWithGithub(callbackURL: string) {
  return authClient.signIn.social({ provider: "github", callbackURL, errorCallbackURL: "/signin" });
}

/** Status codes that mean the server has no sign-in configured (missing env vars) or no auth API at all. */
export const AUTH_UNAVAILABLE_STATUSES = new Set([404, 503]);

/** Signs out, forgets the token and drops cached GitHub data from this tab. */
export async function signOut() {
  const [{ clearPersistedQueryCache }, { useAuthStore }] = await Promise.all([
    import("./queryClient"),
    import("../stores/auth"),
  ]);

  try {
    await authClient.signOut();
  } finally {
    // Always clear local authentication and private cached data,
    // even if the server sign-out request fails.
    useAuthStore.getState().setToken(null);
    await clearPersistedQueryCache();
    clearValidatorCache();
  }
}

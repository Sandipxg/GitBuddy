import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { queryClient, queryPersister, CACHE_MAX_AGE } from "./lib/queryClient";
import "@fontsource-variable/onest";
import "@fontsource-variable/tektur";
import "@fontsource/caveat-brush";
import "@fontsource-variable/doto";
import "@fontsource-variable/geist-mono";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/search.css";
import "./styles/home.css";
import "./styles/landing.css";
import "./styles/leaderboard.css";
import "./styles/profile.css";
import "./styles/compare.css";
import "./styles/repo.css";
import "./styles/feedback.css";
import "./styles/export.css";
import "./styles/polish.css";
import "./styles/playful.css";
import "./styles/wrap.css";
import { Analytics } from "@vercel/analytics/react";
import App from "./App";
import { removeLegacyToken } from "./stores/settings";

{
  const key = "gpa-theme";
  const stored = localStorage.getItem(key);
  document.documentElement.dataset.theme =
    // The playful theme is light first: dark only when the user chose it.
    stored === "dark" ? "dark" : "light";
}

removeLegacyToken();

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found");

createRoot(root).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister!,
        maxAge: CACHE_MAX_AGE,
        buster: "v1",
        // Never write the GitHub token (meta.persist === false) to sessionStorage.
        dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" && q.meta?.persist !== false },
      }}
    >
      <App />
      {/* Vercel Web Analytics: cookie-less page views and visitors (production only). */}
      <Analytics />
    </PersistQueryClientProvider>
  </StrictMode>,
);

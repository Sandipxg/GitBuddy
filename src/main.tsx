import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { queryClient, queryPersister, CACHE_MAX_AGE, shouldPersistQuery } from "./lib/queryClient";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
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
import App from "./App";
import PwaRegistrationProvider from "./components/PwaRegistrationProvider";
import { removeLegacyToken } from "./stores/settings";

{
  const key = "gpa-theme";
  const stored = localStorage.getItem(key);
  document.documentElement.dataset.theme =
    stored === "light" || stored === "dark"
      ? stored
      : window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

removeLegacyToken();

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found");

const appContent = (
  <StrictMode>
    <App />
  </StrictMode>
);

createRoot(root).render(
  <PwaRegistrationProvider>
    {queryPersister ? (
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister: queryPersister,
          maxAge: CACHE_MAX_AGE,
          buster: "v1",
          // Never write tokens or authenticated GitHub responses (meta.persist === false) to localStorage.
          dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
        }}
      >
        {appContent}
      </PersistQueryClientProvider>
    ) : (
      <QueryClientProvider client={queryClient}>{appContent}</QueryClientProvider>
    )}
  </PwaRegistrationProvider>,
);

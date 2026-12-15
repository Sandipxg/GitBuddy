import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { queryClient, queryPersister, CACHE_MAX_AGE } from "./lib/queryClient";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/search.css";
import "./styles/home.css";
import "./styles/landing.css";
import "./styles/profile.css";
import "./styles/compare.css";
import "./styles/repo.css";
import "./styles/feedback.css";
import "./styles/export.css";
import "./styles/polish.css";
import App from "./App";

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
        dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" },
      }}
    >
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
);

/// <reference types="vitest/config" />
import { createServer, defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import type { IncomingMessage, ServerResponse } from "node:http";

const SERVER_ENV = [
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "DATABASE_URL",
  "GITHUB_TOKEN",
  "LEADERBOARD_SALT",
];

/** Vercel functions served by the dev and preview servers, by URL prefix. */
const API_ROUTES: [prefix: string, module: string][] = [
  ["/api/auth", "/api/auth.ts"],
  ["/api/leaderboard", "/api/leaderboard.ts"],
  ["/api/card", "/api/card.ts"],
];

/**
 * Serves the Vercel functions in api/ (sign-in, leaderboard) during `vite dev`
 * and `vite preview`, so they work locally without the Vercel CLI.
 * Server-only variables are read from .env files here and never reach the client bundle.
 */
function authApi(): Plugin {
  let loader: ViteDevServer | null = null;
  const middleware = (getLoader: () => Promise<ViteDevServer>) => async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const route = API_ROUTES.find(([prefix]) => req.url === prefix || req.url?.startsWith(prefix + "/") || req.url?.startsWith(prefix + "?"));
    if (!route) return next();
    try {
      const mod = (await (await getLoader()).ssrLoadModule(route[1])) as { handle: (r: Request) => Promise<Response> };
      const { toNodeHandler } = await import("better-auth/node");
      await toNodeHandler(mod.handle)(req, res);
    } catch (err) {
      res.statusCode = 500;
      res.end(String(err));
    }
  };
  return {
    name: "api-routes",
    config(_, { mode }) {
      const env = loadEnv(mode, process.cwd(), "");
      for (const key of SERVER_ENV) if (env[key] && !process.env[key]) process.env[key] = env[key];
    },
    configureServer(server) {
      server.middlewares.use(middleware(async () => server));
    },
    configurePreviewServer(server) {
      server.middlewares.use(
        middleware(async () => (loader ??= await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom" }))),
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    authApi(),
    VitePWA({
      // "prompt" strategy: service worker waits for user approval before
      // activating the new version. We show a custom "Update available" banner.
      registerType: "prompt",

      // Include all built assets in the precache manifest automatically.
      includeAssets: ["Gpa.png", "icons/icon-192.png", "icons/icon-512.png"],

      // Web App Manifest — makes the app installable.
      manifest: {
        name: "GitBuddy",
        short_name: "GitBuddy",
        description: "Analyze GitHub profiles, explore repos and track open-source programs.",
        start_url: "/app",
        display: "standalone",
        // Brand purple from tokens.css --brand
        theme_color: "#8b5cf6",
        // Dark background from tokens.css --bg
        background_color: "#0a0b18",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            // "any" = used as the maskable adaptive icon on Android
            purpose: "any maskable",
          },
        ],
      },

      // Workbox service worker configuration.
      workbox: {
        // --- App shell: cache all Vite-built JS / CSS / font files ---
        // These files have content-hash names so they are safe to cache forever.
        globPatterns: ["**/*.{js,css,woff2,html,png,svg,ico}"],

        // --- Runtime caching rules ---
        runtimeCaching: [
          // 1. AUTH ENDPOINTS — NEVER CACHE.
          //    Any request to /api/auth/* must always go to the network.
          //    Caching auth responses would be a security risk.
          {
            urlPattern: /^https?:\/\/.*\/api\/auth\//,
            handler: "NetworkOnly",
            options: { cacheName: "auth-never-cache" },
          },

          // 2. GitHub API responses — NetworkFirst.
          //    Try the network; on failure serve the cached version so the
          //    user can still read their last-fetched report offline.
          {
            urlPattern: /^https:\/\/api\.github\.com\//,
            handler: "NetworkFirst",
            options: {
              cacheName: "github-api-cache",
              networkTimeoutSeconds: 10,
              expiration: {
                maxEntries: 50,
                // 1 hour — matches CACHE_MAX_AGE in queryClient.ts
                maxAgeSeconds: 60 * 60,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },

          // 3. Navigation requests (HTML pages) — NetworkFirst.
          //    Serve the latest index.html from network; fall back to cache offline.
          {
            urlPattern: /\/$/,
            handler: "NetworkFirst",
            options: {
              cacheName: "pages-cache",
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 10, maxAgeSeconds: 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Keep heavy, rarely-changing libraries in their own long-cached chunks.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("recharts") || id.includes("d3-")) return "charts";
          if (id.includes("framer-motion") || id.includes("/motion/") || id.includes("motion-")) return "motion";
          if (id.includes("react-dom") || id.includes("/react/") || id.includes("scheduler")) return "react";
          return undefined;
        },
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    // GitBuddy Bot scripts have their own `node --test` suite (npm run test:bot).
    exclude: ["**/node_modules/**", "**/dist/**", ".github/**"],
  },
});

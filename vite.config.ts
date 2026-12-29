/// <reference types="vitest/config" />
import { createServer, defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import type { IncomingMessage, ServerResponse } from "node:http";
import { isCacheableGithubApiRequest, isSameOriginApiRequest } from "./src/lib/pwaCache";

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
      includeAssets: ["Gpa.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"],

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
            purpose: "any",
          },
          {
            src: "/icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },

      // Workbox service worker configuration.
      workbox: {
        // --- App shell: cache all Vite-built JS / CSS / font files ---
        // These files have content-hash names so they are safe to cache forever.
        globPatterns: ["**/*.{js,css,woff2,html,png,svg,ico}"],
        navigateFallbackDenylist: [/^\/api(?:\/|$)/],

        // --- Runtime caching rules ---
        runtimeCaching: [
          // 1. API ENDPOINTS — NEVER CACHE.
          //    Authentication and server endpoints must always go to the network.
          {
            urlPattern: isSameOriginApiRequest,
            handler: "NetworkOnly",
            options: { cacheName: "api-never-cache" },
          },

          // 2. Public GitHub API responses — NetworkFirst.
          //    Authenticated requests are excluded because URL-only caching
          //    could expose one user's response to another user.
          {
            urlPattern: isCacheableGithubApiRequest,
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
        ],
      },
    }),
  ],
  build: {
    modulePreload: {
      // advancedChunks emits this group as charts-[hash].js; omit it from HTML preloads so Landing
      // does not download charts, while chart routes still load the chunk on demand.
      resolveDependencies: (_, dependencies, { hostType }) =>
        hostType === "html" ? dependencies.filter((dependency) => !dependency.includes("charts-")) : dependencies,
    },
    rollupOptions: {
      output: {
        advancedChunks: {
          groups: [
            {
              name: "react",
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              priority: 2,
            },
            {
              // Keep React out of the recursive charts group so non-chart pages don't request charts.
              name(id) {
                if (!id.includes("node_modules")) return null;
                if (id.includes("recharts") || id.includes("d3-")) return "charts";
                if (id.includes("framer-motion") || id.includes("/motion/") || id.includes("motion-")) return "motion";
                return null;
              },
              priority: 1,
            },
          ],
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
    exclude: ["**/node_modules/**", "**/dist/**", ".github/**", "e2e/**"],
  },
});

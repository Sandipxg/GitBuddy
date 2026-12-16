/// <reference types="vitest/config" />
import { createServer, defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";

const SERVER_ENV = ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL"];

/**
 * Serves the Vercel function in api/auth.ts under /api/auth during `vite dev`
 * and `vite preview`, so sign-in works locally without the Vercel CLI.
 * Server-only variables are read from .env files here and never reach the client bundle.
 */
function authApi(): Plugin {
  let loader: ViteDevServer | null = null;
  const middleware = (getLoader: () => Promise<ViteDevServer>) => async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith("/api/auth")) return next();
    try {
      const mod = (await (await getLoader()).ssrLoadModule("/api/auth.ts")) as typeof import("./api/auth");
      const { toNodeHandler } = await import("better-auth/node");
      await toNodeHandler(mod.handle)(req, res);
    } catch (err) {
      res.statusCode = 500;
      res.end(String(err));
    }
  };
  return {
    name: "auth-api",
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
  plugins: [react(), authApi()],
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
  },
});

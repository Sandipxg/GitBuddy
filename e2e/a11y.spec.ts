import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mockAuth, mockGitHubApi } from "./mocks";

interface A11yPage {
  name: string;
  path: string;
  auth: "signed-in" | "signed-out";
  ready: (p: Page) => ReturnType<Page["locator"]>;
  seed?: (p: Page) => Promise<unknown>;
}

const WATCHLIST_SEED = {
  state: {
    accounts: {
      u1: [{ fullName: "acme/proj", since: Date.parse("2026-12-20T00:00:00Z") }],
    },
  },
  version: 0,
};

// Issue #57: no serious or critical axe violations on the main pages, in both themes.
const PAGES: readonly A11yPage[] = [
  { name: "landing", path: "/", auth: "signed-out", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "sign-in", path: "/signin", auth: "signed-out", ready: (p: Page) => p.getByRole("button", { name: /continue with github/i }) },
  { name: "home", path: "/app", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "analyze", path: "/analyze/octocat", auth: "signed-in", ready: (p: Page) => p.getByRole("link", { name: "hello-world" }).first() },
  { name: "Repo Buddy", path: "/repo/acme/proj", auth: "signed-in", ready: (p: Page) => p.getByText("Improve button focus ring") },
  { name: "leaderboard", path: "/leaderboard", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "docs", path: "/docs", auth: "signed-in", ready: (p: Page) => p.getByRole("link", { name: "Check my rank" }) },
  { name: "programs", path: "/programs", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "compare", path: "/compare/octocat/hubot", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "contributions", path: "/contributions/octocat", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "my profile", path: "/me", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "card", path: "/card/octocat", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "Repo compare", path: "/repo-compare", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { level: 1 }) },
  { name: "watchlist (empty)", path: "/watchlist", auth: "signed-in", ready: (p: Page) => p.getByText(/choose Watch to get started/i) },
  {
    name: "watchlist",
    path: "/watchlist",
    auth: "signed-in",
    seed: (p: Page) =>
      p.addInitScript((seed) => {
        localStorage.setItem("gitbuddy-watchlist", JSON.stringify(seed));
      }, WATCHLIST_SEED),
    ready: (p: Page) => p.getByRole("link", { name: "#11 Improve button focus ring" }),
  },
  { name: "not found", path: "/this-does-not-exist", auth: "signed-in", ready: (p: Page) => p.getByRole("heading", { name: "This page doesn't exist" }) },
];

/** Scroll through the page so reveal-on-scroll content is shown before the scan. */
async function revealAll(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 100));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500); // let entrance animations finish
}

for (const theme of ["dark", "light"] as const) {
  for (const { name, path, auth, ready, seed } of PAGES) {
    test(`a11y: ${name} (${theme})`, async ({ page }) => {
      test.slow(); // long pages take a while to scroll through before the scan
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("gpa-theme", t), theme);
      if (seed) await seed(page);
      await mockAuth(page, auth);
      await mockGitHubApi(page);
      await page.goto(path);
      await expect(ready(page).first()).toBeVisible();
      await revealAll(page);

      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const blocking = violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => ({
          rule: v.id,
          nodes: v.nodes.map((n) => `${n.target.join(" ")} :: ${n.any[0]?.message ?? n.failureSummary}`),
        }));
      expect(blocking).toEqual([]);
    });
  }
}

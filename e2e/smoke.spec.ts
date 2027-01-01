import { expect, test } from "@playwright/test";
import { blockExternalNetwork, mockAuth, mockGitHubApi } from "./mocks";

const WATCHLIST_SEED = {
  state: {
    accounts: {
      u1: [{ fullName: "acme/proj", since: Date.parse("2026-12-20T00:00:00Z") }],
    },
  },
  version: 0,
};

test("landing page renders", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Check my rank" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Earn badges, tier by tier" })).toBeAttached();
  await expect(page.getByRole("link", { name: /Get your card/ })).toBeAttached();
  expect(errors).toEqual([]);
});

test("sign-in gate shows for signed-out visitors", async ({ page }) => {
  await mockAuth(page, "signed-out");
  await page.goto("/app");

  await expect(page.getByRole("button", { name: /continue with github/i })).toBeVisible();
  await expect(page.getByRole("navigation", { name: /primary/i })).toHaveCount(0);
});

test("analyze a profile", async ({ page }) => {
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);

  await page.goto("/analyze/octocat");
  await expect(page.getByRole("heading", { name: "The Octocat" })).toBeVisible();
  await expect(page.getByText("@octocat")).toBeVisible();
  await expect(page.getByText("Developer score", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "hello-world" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Issues & pull requests" })).toBeVisible();
  await expect(page.getByText("Merge rate")).toBeVisible();
});

test("open Repo Buddy report", async ({ page }) => {
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);

  await page.goto("/repo/acme/proj");
  await expect(page.getByRole("heading", { name: /acme\s*\/\s*proj/ })).toBeVisible();
  await expect(page.getByText("Beginner friendliness")).toBeVisible();
  await expect(page.getByText("Improve button focus ring")).toBeVisible();
});

test("open a program", async ({ page }) => {
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);

  await page.goto("/programs/gssoc");
  await expect(page.getByRole("heading", { name: "GirlScript Summer of Code" })).toBeVisible();
  await expect(page.getByText("Add dark mode toggle to docs")).toBeVisible();
  await expect(page.getByRole("link", { name: "acme/starter-kit" })).toBeVisible();
});

test("switch commit activity between weekly and monthly on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);
  let requests = 0;
  await page.route("**/repos/acme/proj/stats/commit_activity", (route) => {
    requests++;
    const now = new Date();
    const week = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - now.getUTCDay());
    return route.fulfill({ json: [{ week: week / 1000, days: [120, 0, 0, 0, 0, 0, 0] }] });
  });
  await page.goto("/repo/acme/proj");
  const chart = page.getByRole("region", { name: "Commit activity" });
  await expect(chart.locator("dl").getByText("Peak week")).toBeVisible();
  await expect(chart.locator("dd")).toHaveText(["120", "10", /.+/]);
  expect(requests).toBe(1);
  await chart.getByRole("button", { name: "Monthly" }).click();
  await expect(chart.locator("dl").getByText("Peak month")).toBeVisible();
  await expect(chart.locator("dd")).toHaveText(["120", "10", /.+/]);
  await chart.getByRole("button", { name: "Weekly" }).click();
  await expect(chart.locator("dl").getByText("Peak week")).toBeVisible();
  await chart.getByRole("button", { name: "Monthly" }).click();
  await expect(chart.locator("dl").getByText("Peak month")).toBeVisible();
  expect(requests).toBe(1);
});

test("watchlist shows empty state when no repositories are watched", async ({ page }) => {
  await blockExternalNetwork(page);
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);

  await page.goto("/watchlist");
  await expect(page.getByRole("heading", { name: "Watchlist" })).toBeVisible();
  await expect(page.getByText(/choose Watch to get started/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Repo Buddy" }).first()).toBeVisible();
});

test("watchlist lists watched repositories and new beginner issues on phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await blockExternalNetwork(page);
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);
  await page.addInitScript((seed) => {
    localStorage.setItem("gitbuddy-watchlist", JSON.stringify(seed));
  }, WATCHLIST_SEED);

  await page.goto("/watchlist");
  await expect(page.getByRole("heading", { name: "Watchlist" })).toBeVisible();
  await expect(page.getByRole("link", { name: "acme/proj" })).toBeVisible();
  await expect(page.getByText("1 new since last visit")).toBeVisible();
  await expect(page.getByRole("link", { name: "#11 Improve button focus ring" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unwatch" })).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test("compare two profiles", async ({ page }) => {
  await blockExternalNetwork(page);
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);

  await page.goto("/compare/octocat/hubot");
  await expect(page.getByRole("heading", { name: "Compare two developers" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The Octocat", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hubot", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await expect(page.getByRole("button", { name: "JSON" })).toBeVisible();
  await expect(page.getByRole("button", { name: "CSV" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
});

test("404 page renders and Home link navigates to app home", async ({ page }) => {
  await blockExternalNetwork(page);
  await mockAuth(page, "signed-in");
  await mockGitHubApi(page);

  await page.goto("/this-does-not-exist");
  await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
  await page.getByRole("navigation", { name: "Explore GitBuddy" }).getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

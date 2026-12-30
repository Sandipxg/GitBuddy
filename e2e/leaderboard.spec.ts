import { expect, test } from "@playwright/test";
import { blockExternalNetwork, mockAuth, mockLeaderboardApi } from "./mocks";

const BADGE_FAMILY_NAMES = [
  "Top of the board",
  "Pull requests",
  "Streak",
  "Regular",
  "Commits",
  "Reviewer",
  "Explorer",
  "Contributions",
  "On fire",
  "Founding 100",
] as const;

test("leaderboard renders rows, ranks, Pulse and filters by league on desktop", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await blockExternalNetwork(page);
  await mockAuth(page, "signed-in");
  await mockLeaderboardApi(page);

  await page.goto("/leaderboard");
  await expect(page.getByRole("heading", { name: "Where do you rank?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top 50", exact: true })).toBeVisible();
  await expect(page.getByText("4 developers")).toBeVisible();

  await expect(page.getByRole("link", { name: /^Rank 1: Ada Lovelace \(@ada\), Supernova league, Pulse 86\.4/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Rank 2: Dan Abramov \(@gaearon\), Nova league, Pulse 69\.7/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Rank 3 \(you\): The Octocat \(@octocat\), Comet league, Pulse 52\.5/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Rank 4: linus \(@linus\), Blaze league, Pulse 34\.2/ })).toBeVisible();

  await expect(page.getByRole("link", { name: /You're number 3\. Open My Profile/ })).toBeVisible();

  const filterGroup = page.getByRole("group", { name: "Filter by league" });
  await filterGroup.getByRole("button", { name: "Nova", exact: true }).click();
  await expect(page).toHaveURL(/\/leaderboard\?league=nova$/);
  await expect(filterGroup.getByRole("button", { name: "Nova", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Top 50 in Nova" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Rank 2: Dan Abramov/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Rank 1: Ada Lovelace/ })).toHaveCount(0);

  await filterGroup.getByRole("button", { name: "Spark", exact: true }).click();
  await expect(page).toHaveURL(/\/leaderboard\?league=spark$/);
  await expect(page.getByText("No one is in the Spark league right now.")).toBeVisible();

  await filterGroup.getByRole("button", { name: "All", exact: true }).click();
  await expect(page).toHaveURL(/\/leaderboard$/);
  await expect(page.getByRole("link", { name: /^Rank 1: Ada Lovelace/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("How ranking works opens the guide listing every badge family", async ({ page }) => {
  await blockExternalNetwork(page);
  await mockAuth(page, "signed-out");
  await mockLeaderboardApi(page);

  await page.goto("/leaderboard");
  await page.getByRole("link", { name: "How ranking works", exact: true }).click();

  await expect(page).toHaveURL(/\/docs$/);
  const guide = page.getByRole("region", { name: "How ranking works" });
  await expect(guide).toBeVisible();
  for (const name of BADGE_FAMILY_NAMES) {
    await expect(guide.getByText(name, { exact: true }).first()).toBeVisible();
  }
});

test("leaderboard and My Profile card/badges work at phone width without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await blockExternalNetwork(page);
  await mockAuth(page, "signed-in");
  await mockLeaderboardApi(page);

  await page.goto("/leaderboard");
  await expect(page.getByRole("link", { name: /^Rank 1: Ada Lovelace/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Rank 3 \(you\): The Octocat/ })).toBeVisible();

  const filterGroup = page.getByRole("group", { name: "Filter by league" });
  await filterGroup.getByRole("button", { name: "Nova", exact: true }).click();
  await expect(page).toHaveURL(/\/leaderboard\?league=nova$/);
  await expect(page.getByRole("link", { name: /^Rank 2: Dan Abramov/ })).toBeVisible();

  const lbOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(lbOverflow).toBe(false);

  await page.getByRole("link", { name: /You're number 3\. Open My Profile/ }).click();
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByRole("img", { name: /GitBuddy card for @octocat: number 3, Pulse 52\.5, Comet league/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Badges/ })).toBeVisible();
  await expect(page.getByLabel("Your badges")).toContainText("Founding 100");

  const meOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(meOverflow).toBe(false);
});

// Run with: node --test .github/bot/test/
const test = require("node:test");
const assert = require("node:assert/strict");
const { runMode } = require("../find-pr.cjs");

test("a manual run reviews the PR given by number", () => {
  assert.equal(runMode("workflow_dispatch", undefined), "dispatch");
});

test("the PR trigger reviews the PR that fired it", () => {
  assert.equal(runMode("workflow_run", { path: ".github/workflows/bot-pr-trigger.yml", name: "GitBuddy Bot · PR trigger" }), "trigger");
});

test("the schedule and finished CI runs sweep", () => {
  assert.equal(runMode("schedule", undefined), "sweep");
  assert.equal(runMode("workflow_run", { path: ".github/workflows/ci.yml", name: "CI" }), "sweep");
});

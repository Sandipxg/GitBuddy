// Exercises the merge decision against a fake GitHub API.
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../lib.cjs");
const { tryMerge } = require("../automerge.cjs");

const SHA = "a".repeat(40);
const repo = { owner: "Sandipxg", repo: "GitBuddy" };
const core = { info() {}, warning() {} };

function fakeGithub({ pr = {}, comments = [], reviews = [], files = ["src/lib/format.ts"], checks = [["Lint · Typecheck · Test · Build", "success"]], statuses = [], waitingRuns = [] } = {}) {
  const calls = { merged: false, comments: [], approvedRuns: [], closed: [] };
  const basePr = {
    number: 7, state: "open", draft: false, mergeable: true, mergeable_state: "clean", title: "fix: thing", labels: [],
    additions: 10, deletions: 2, created_at: "2026-01-01T00:00:00Z", author_association: "CONTRIBUTOR",
    user: { login: "alice", type: "User" }, head: { sha: SHA, ref: "fix", repo: { full_name: "alice/GitBuddy" } },
    base: { ref: "Contributors-branch", repo: { default_branch: "main" } }, ...pr,
  };
  const lists = {
    comments: comments.map((c) => (typeof c === "string" ? { user: { login: L.BOT_LOGIN }, body: c } : c)),
    reviews,
    files: files.map((f) => (typeof f === "string" ? { filename: f } : f)),
    checks: checks.map(([name, conclusion], i) => ({ name, status: conclusion ? "completed" : "in_progress", conclusion, started_at: `2026-01-01T00:0${i}:00Z` })),
  };
  const rest = {
    pulls: {
      get: async () => ({ data: basePr }),
      listReviews: "reviews", listFiles: "files",
      merge: async () => { calls.merged = true; return { data: {} }; },
    },
    issues: {
      listComments: "comments",
      createComment: async ({ body }) => { calls.comments.push(body); return { data: { id: 1 } }; },
      get: async ({ issue_number }) => ({ data: { number: issue_number, state: issue_number === 99 ? "closed" : "open" } }),
      update: async ({ issue_number, state }) => { if (state === "closed") calls.closed.push(issue_number); return { data: {} }; },
    },
    checks: { listForRef: "checks" },
    repos: { getCombinedStatusForRef: async () => ({ data: { statuses } }) },
    git: { deleteRef: async () => ({}) },
    actions: { listWorkflowRunsForRepo: async () => ({ data: { workflow_runs: waitingRuns.map((id) => ({ id })) } }) },
  };
  const request = async (route, params) => {
    if (route.includes("/approve")) calls.approvedRuns.push(params.run_id);
    return { data: {} };
  };
  return { calls, github: { rest, request, paginate: async (key) => lists[key] } };
}

const approve = L.marker("review", { sha: SHA, verdict: "approve", risk: "low" });

test("merges when the bot approved the latest commit and checks are green", async () => {
  const { github, calls } = fakeGithub({ comments: [approve] });
  const r = await tryMerge(github, core, repo, 7);
  assert.equal(r.merged, true, r.why);
  assert.ok(calls.comments.some((c) => c.includes("@alice") && c.includes("Thanks for your contribution")));
});

test("does not merge when the approval is for an older commit", async () => {
  const { github, calls } = fakeGithub({ comments: [L.marker("review", { sha: "b".repeat(40), verdict: "approve", risk: "low" })] });
  assert.equal((await tryMerge(github, core, repo, 7)).merged, false);
  assert.equal(calls.merged, false);
});

test("protected paths need a maintainer", async () => {
  const { github } = fakeGithub({ comments: [approve], files: ["api/auth.ts"] });
  const r = await tryMerge(github, core, repo, 7);
  assert.equal(r.merged, false);
  assert.match(r.why, /protected/);
});

test("renaming a protected file away still needs a maintainer", async () => {
  const { github, calls } = fakeGithub({ comments: [approve], files: [{ filename: "src/lib/old.ts", previous_filename: "api/auth.ts" }] });
  const r = await tryMerge(github, core, repo, 7);
  assert.equal(r.merged, false);
  assert.match(r.why, /protected/);
  assert.equal(calls.merged, false);
});

test("maintainer label merges protected changes", async () => {
  const { github } = fakeGithub({ files: ["api/auth.ts"], pr: { labels: [{ name: "ready to merge" }] } });
  assert.equal((await tryMerge(github, core, repo, 7)).merged, true);
});

test("maintainer changes-requested blocks", async () => {
  const { github } = fakeGithub({ reviews: [{ author_association: "OWNER", user: { login: "Sandipxg" }, state: "CHANGES_REQUESTED" }] });
  assert.equal((await tryMerge(github, core, repo, 7)).merged, false);
});

test("waits for pending or failing checks; ignores Vercel", async () => {
  let g = fakeGithub({ comments: [approve], checks: [["Lint · Typecheck · Test · Build", null]] });
  assert.match((await tryMerge(g.github, core, repo, 7)).why, /waiting/);
  g = fakeGithub({ comments: [approve], checks: [["Lint · Typecheck · Test · Build", "failure"]] });
  assert.match((await tryMerge(g.github, core, repo, 7)).why, /failing/);
  g = fakeGithub({ comments: [approve], checks: [["Lint · Typecheck · Test · Build", "success"]], statuses: [{ context: "Vercel", state: "failure" }] });
  assert.equal((await tryMerge(g.github, core, repo, 7)).merged, true);
  g = fakeGithub({ comments: [approve], checks: [] });
  assert.match((await tryMerge(g.github, core, repo, 7)).why, /not run yet/);
});

test("drafts, holds and conflicts are never merged", async () => {
  for (const pr of [{ draft: true }, { labels: [{ name: "do-not-merge" }] }, { title: "WIP: thing" }, { mergeable: false, mergeable_state: "dirty" }]) {
    const { github, calls } = fakeGithub({ comments: [approve], pr: { ...pr, labels: pr.labels || [{ name: "ready to merge" }] } });
    assert.equal((await tryMerge(github, core, repo, 7)).merged, false, JSON.stringify(pr));
    assert.equal(calls.merged, false);
  }
});

test("dependabot patch merges, major does not", async () => {
  const dep = { user: { login: "dependabot[bot]", type: "Bot" }, files: undefined };
  let g = fakeGithub({ files: ["package.json"], pr: { ...dep, title: "chore(deps): bump vite from 7.2.4 to 7.2.5" } });
  assert.equal((await tryMerge(g.github, core, repo, 7)).merged, true);
  g = fakeGithub({ files: ["package.json"], pr: { ...dep, title: "chore(deps): bump vite from 7.2.4 to 8.0.0" } });
  assert.equal((await tryMerge(g.github, core, repo, 7)).merged, false);
});

test("PRs younger than minAgeHours wait", async () => {
  const { github } = fakeGithub({ comments: [approve], pr: { created_at: new Date().toISOString() } });
  assert.match((await tryMerge(github, core, repo, 7)).why, /younger/);
});

test("approves first-time contributors' waiting CI runs once the merge is approved", async () => {
  const { github, calls } = fakeGithub({ comments: [approve], checks: [], waitingRuns: [11, 12] });
  const r = await tryMerge(github, core, repo, 7);
  assert.equal(r.merged, false);
  assert.match(r.why, /CI is now running/);
  assert.deepEqual(calls.approvedRuns, [11, 12]);
});

test("never approves waiting runs for a PR that is not approved", async () => {
  const { github, calls } = fakeGithub({ comments: [], checks: [], waitingRuns: [11] });
  assert.equal((await tryMerge(github, core, repo, 7)).merged, false);
  assert.deepEqual(calls.approvedRuns, []);
});

test("protected paths keep CI waiting for the owner", async () => {
  const { github, calls } = fakeGithub({ comments: [approve], files: [".github/workflows/ci.yml"], checks: [], waitingRuns: [11] });
  assert.equal((await tryMerge(github, core, repo, 7)).merged, false);
  assert.deepEqual(calls.approvedRuns, []);
});

test("thanks the contributor once, never the owner", async () => {
  const { thank } = require("../automerge.cjs");
  const config = L.loadConfig();
  let g = fakeGithub();
  assert.equal(await thank(g.github, repo, { number: 7, user: { login: "alice", type: "User" } }, config), true);
  g = fakeGithub({ comments: [L.marker("thanks")] });
  assert.equal(await thank(g.github, repo, { number: 7, user: { login: "alice", type: "User" } }, config), false);
  g = fakeGithub();
  assert.equal(await thank(g.github, repo, { number: 7, user: { login: config.owner, type: "User" } }, config), false);
});

test("closes linked issues that are still open after merging", async () => {
  const { github, calls } = fakeGithub({ comments: [approve], pr: { body: "<!-- e.g. Closes #123 -->\nCloses #52, fixes #99" } });
  assert.equal((await tryMerge(github, core, repo, 7)).merged, true);
  assert.deepEqual(calls.closed, [52]);
});

test("trusts review markers from the bot or the owner, never from others", async () => {
  let g = fakeGithub({ comments: [{ user: { login: "mallory" }, body: approve }] });
  assert.equal((await tryMerge(g.github, core, repo, 7)).merged, false);
  g = fakeGithub({ comments: [{ user: { login: L.loadConfig().owner }, body: approve }] });
  assert.equal((await tryMerge(g.github, core, repo, 7)).merged, true);
});

test("never merges into the deployment branch, even when approved", async () => {
  const { github, calls } = fakeGithub({ comments: [approve], pr: { labels: [{ name: "ready to merge" }], base: { ref: "main", repo: { default_branch: "main" } } } });
  const r = await tryMerge(github, core, repo, 7);
  assert.equal(r.merged, false);
  assert.match(r.why, /Contributors-branch/);
  assert.equal(calls.merged, false);
});

test("holds SWoC PRs until the coding period starts, unless a maintainer forces the merge", async () => {
  const hold = new Date(L.loadConfig().swoc.holdUntil).getTime();
  const realNow = Date.now;
  try {
    Date.now = () => hold - 60_000;
    let g = fakeGithub({ comments: [approve], pr: { labels: [{ name: "SWoC27" }] } });
    const r = await tryMerge(g.github, core, repo, 7);
    assert.equal(r.merged, false);
    assert.match(r.why, /counts for SWoC27/);
    g = fakeGithub({ comments: [approve], pr: { labels: [{ name: "SWoC27" }] } });
    assert.equal((await tryMerge(g.github, core, repo, 7, { force: true })).merged, true);
    g = fakeGithub({ comments: [approve] });
    assert.equal((await tryMerge(g.github, core, repo, 7)).merged, true);
    // Unlabelled PR linked to a SWoC issue is held too.
    g = fakeGithub({ comments: [approve], pr: { body: "Closes #52" } });
    g.github.rest.issues.get = async () => ({ data: { number: 52, state: "open", labels: [{ name: "SWoC27" }] } });
    assert.match((await tryMerge(g.github, core, repo, 7)).why, /counts for SWoC27/);
    Date.now = () => hold + 60_000;
    g = fakeGithub({ comments: [approve], pr: { labels: [{ name: "SWoC27" }] } });
    assert.equal((await tryMerge(g.github, core, repo, 7)).merged, true);
  } finally {
    Date.now = realNow;
  }
});

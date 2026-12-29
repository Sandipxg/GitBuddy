// Works out which pull requests a bot-pr.yml run should handle and which of them need a (new) review.
//  - workflow_run: the PR whose head commit fired the trigger (nothing the trigger produced is trusted)
//  - workflow_dispatch: the PR given by number, always reviewed
//  - sweep (schedule, or any CI run finishing): open PRs whose latest commit has no review yet. This
//    catches PRs from first-time contributors, whose trigger run waits for a maintainer's approval.
//    GitHub runs schedules hours late, so CI runs (any PR, or a push to main) also start a sweep.
// Outputs JSON arrays of PR numbers: `hygiene` (checklist and labels) and `review` (Claude review).
const L = require("./lib.cjs");

const SWEEP_MAX = 3; // reviews per sweep
const SWEEP_QUIET_MINUTES = 15; // leave very fresh pushes to the trigger path
const TRIGGER_WORKFLOW = ".github/workflows/bot-pr-trigger.yml";

// "dispatch" (one PR by number), "trigger" (the PR whose event fired bot-pr-trigger.yml) or "sweep".
function runMode(eventName, workflowRun) {
  if (eventName === "workflow_dispatch") return "dispatch";
  if (eventName === "workflow_run" && workflowRun?.path === TRIGGER_WORKFLOW) return "trigger";
  return "sweep";
}

async function reviewedHead(github, repo, pr) {
  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: pr.number, per_page: 100 });
  return comments.some((c) => L.isTrusted(c) && L.parseMarker(c.body, "review")?.sha === pr.head.sha);
}

function reviewable(pr, config) {
  return pr.state === "open" && !pr.draft && !config.review.skipAuthors.includes(pr.user.login);
}

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const hygiene = [];
  const review = [];

  const mode = runMode(context.eventName, context.payload.workflow_run);
  core.info(`Mode: ${mode}`);

  if (mode === "dispatch") {
    const n = Number(process.env.PR_NUMBER);
    if (!Number.isInteger(n) || n <= 0) return core.setFailed("pr_number must be a number");
    const { data: pr } = await github.rest.pulls.get({ ...repo, pull_number: n });
    if (pr.state === "open") {
      hygiene.push(n);
      review.push(n);
    }
  } else if (mode === "sweep") {
    const open = await github.paginate(github.rest.pulls.list, { ...repo, state: "open", sort: "created", direction: "asc", per_page: 100 });
    for (const pr of open) {
      if (review.length >= SWEEP_MAX) break;
      if (!reviewable(pr, config)) continue;
      if (L.daysBetween(pr.updated_at, new Date()) * 1440 < SWEEP_QUIET_MINUTES) continue;
      if (await reviewedHead(github, repo, pr)) continue;
      hygiene.push(pr.number);
      review.push(pr.number);
    }
  } else {
    const run = context.payload.workflow_run;
    let pr = null;
    const listed = run.pull_requests?.[0]?.number;
    if (listed) pr = (await github.rest.pulls.get({ ...repo, pull_number: listed })).data;
    else {
      // Fork PRs aren't listed on workflow_run: find the open PR whose head is this commit.
      const open = await github.paginate(github.rest.pulls.list, { ...repo, state: "open", per_page: 100 });
      pr = open.find((p) => p.head.sha === run.head_sha) || null;
    }
    if (pr && pr.state === "open") {
      hygiene.push(pr.number);
      if (reviewable(pr, config) && !(await reviewedHead(github, repo, pr))) review.push(pr.number);
    }
  }

  core.info(`Checklist: ${hygiene.map((n) => `#${n}`).join(", ") || "none"} · Review: ${review.map((n) => `#${n}`).join(", ") || "none"}`);
  core.setOutput("hygiene", JSON.stringify(hygiene));
  core.setOutput("review", JSON.stringify(review));
};
module.exports.runMode = runMode;

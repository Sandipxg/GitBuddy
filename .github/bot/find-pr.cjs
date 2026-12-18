// Works out which pull request a bot-pr.yml run is about and whether it needs a (new) review.
// The trigger workflow runs on pull_request without secrets; nothing it produces is trusted:
// the PR is looked up from the GitHub API by the commit that triggered it.
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  let pr = null;

  if (context.eventName === "workflow_dispatch") {
    const n = Number(process.env.PR_NUMBER);
    if (!Number.isInteger(n) || n <= 0) return core.setFailed("pr_number must be a number");
    pr = (await github.rest.pulls.get({ ...repo, pull_number: n })).data;
  } else {
    const run = context.payload.workflow_run;
    const listed = run.pull_requests?.[0]?.number;
    if (listed) pr = (await github.rest.pulls.get({ ...repo, pull_number: listed })).data;
    else {
      // Fork PRs aren't listed on workflow_run: find the open PR whose head is this commit.
      const open = await github.paginate(github.rest.pulls.list, { ...repo, state: "open", per_page: 100 });
      pr = open.find((p) => p.head.sha === run.head_sha) || null;
    }
  }

  if (!pr || pr.state !== "open") {
    core.info("No open pull request for this run");
    return core.setOutput("found", "false");
  }

  let review = context.eventName === "workflow_dispatch";
  if (!review) {
    const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: pr.number, per_page: 100 });
    const reviewed = comments.some((c) => c.user?.login === L.BOT_LOGIN && L.parseMarker(c.body, "review")?.sha === pr.head.sha);
    review = !reviewed && !pr.draft && !config.review.skipAuthors.includes(pr.user.login);
  }
  core.info(`PR #${pr.number} at ${pr.head.sha}: ${review ? "review" : "no review needed"}`);
  core.setOutput("found", "true");
  core.setOutput("number", String(pr.number));
  core.setOutput("review", String(review));
};

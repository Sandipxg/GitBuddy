// Checks every pull request against CONTRIBUTING.md and keeps one checklist comment up to date.
// Welcomes first-time contributors once. Runs from main via workflow_run, so it never executes PR code.
const L = require("./lib.cjs");

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  let { data: pr } = await github.rest.pulls.get({ ...repo, pull_number: Number(process.env.PR_NUMBER) });

  // Contributors' PRs go into the contribution branch; `main` is the owner's deployment branch.
  if (L.shouldRetarget(pr, config)) {
    const from = pr.base.ref;
    try {
      ({ data: pr } = await github.rest.pulls.update({ ...repo, pull_number: pr.number, base: config.contributionBranch }));
      await L.comment(
        github,
        repo,
        pr.number,
        `@${pr.user.login} I've moved this pull request from \`${from}\` to \`${config.contributionBranch}\`. All contributions go into \`${config.contributionBranch}\` (\`${from}\` is the deployment branch). Please base future branches on \`${config.contributionBranch}\` and open pull requests against it. If this one now shows conflicts or unrelated commits, merge \`${config.contributionBranch}\` into your branch.`,
        "retarget",
        { from },
      );
      core.info(`#${pr.number}: moved from ${from} to ${config.contributionBranch}`);
    } catch (e) {
      core.warning(`#${pr.number}: could not move to ${config.contributionBranch}: ${e.message}`);
    }
  }
  const author = pr.user.login;
  if (pr.user.type === "Bot") return;

  // SWoC counts a PR by its own labels: copy the linked issue's SWoC and difficulty labels onto it.
  const swocLabel = config.swoc?.label;
  if (swocLabel) {
    const issueLabelSets = [];
    for (const n of L.linkedIssues(pr.body)) {
      try {
        const { data: issue } = await github.rest.issues.get({ ...repo, issue_number: n });
        if (!issue.pull_request) issueLabelSets.push(issue.labels.map((l) => (typeof l === "string" ? l : l.name)));
      } catch {
        /* missing issue: nothing to copy */
      }
    }
    const add = L.swocLabelsToCopy(pr.labels.map((l) => l.name), issueLabelSets, swocLabel);
    if (add.length) {
      await github.rest.issues.addLabels({ ...repo, issue_number: pr.number, labels: add });
      core.info(`#${pr.number}: copied ${add.join(", ")} from the linked issue`);
    }
  }

  // Welcome first-time contributors once.
  const existing = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: pr.number, per_page: 100 });
  const welcomed = existing.some((c) => L.isTrusted(c) && L.parseMarker(c.body, "welcome"));
  if (!welcomed && ["FIRST_TIME_CONTRIBUTOR", "FIRST_TIMER", "NONE"].includes(pr.author_association)) {
    await L.comment(
      github,
      repo,
      pr.number,
      [
        `👋 Thanks for your first pull request to GitBuddy, @${author}!`,
        "",
        "Here's what happens next:",
        "1. CI runs lint, typecheck, tests and a production build (a maintainer may need to approve the run for first-time contributors).",
        "2. I review the change and leave suggestions inline.",
        "3. Once it's approved and the checks pass, I merge it.",
        "",
        "You can ignore the failing Vercel check on forks (\"Authorization required to deploy\"). Run `npm run check` locally before pushing more commits.",
      ].join("\n"),
      "welcome",
    );
  }

  if (author === config.owner) return;

  const problems = [];
  if (!L.isConventionalTitle(pr.title)) {
    problems.push("**Title**: use [Conventional Commits](https://www.conventionalcommits.org), e.g. `fix(profile): label open issues and PRs` (`feat`, `fix`, `docs`, `test`, `perf`, `refactor`, `style`, `chore`, `ci`).");
  }

  const issues = L.linkedIssues(pr.body);
  if (!issues.length) {
    problems.push("**Linked issue**: add `Closes #123` to the description so the issue closes when this merges.");
  } else {
    for (const n of issues) {
      try {
        const { data: issue } = await github.rest.issues.get({ ...repo, issue_number: n });
        const assignees = (issue.assignees || []).map((a) => a.login);
        if (issue.pull_request) continue;
        if (issue.state === "closed") problems.push(`**#${n}** is already closed. Is this PR still needed?`);
        else if (assignees.length && !assignees.includes(author)) {
          problems.push(`**#${n}** is assigned to @${assignees.join(", @")}. Please ask on the issue before working on it (see CONTRIBUTING.md).`);
        } else if (!assignees.length) {
          problems.push(`**#${n}** isn't assigned to you yet. Comment \`/assign\` on the issue.`);
        }
      } catch (e) {
        if (e.status === 404) problems.push(`**#${n}** doesn't exist in this repository.`);
        else throw e;
      }
    }
  }

  const body = pr.body || "";
  if (body.trim().length < 30) problems.push("**Description**: say what changed and why, and fill in the PR template.");

  const files = await github.paginate(github.rest.pulls.listFiles, { ...repo, pull_number: pr.number, per_page: 100 });
  const names = files.map((f) => f.filename);
  const visual = names.some((f) => /^src\/(components|pages|styles)\//.test(f) && !/\.test\.tsx?$/.test(f));
  if (visual && !/!\[|<img|\.png|\.jpg|\.gif|\.mp4|user-attachments/i.test(body)) {
    problems.push("**Screenshots**: this changes the UI, so please add before/after screenshots.");
  }
  if (names.some((f) => /(^|\/)\.env($|\.)/.test(f) && !f.endsWith(".env.example"))) {
    problems.push("**Secrets**: remove the `.env` file from this PR.");
  }
  const libNoTest = names.filter((f) => /^src\/lib\/[^/]+\.ts$/.test(f) && !f.endsWith(".test.ts"));
  for (const f of libNoTest) {
    const test = f.replace(/\.ts$/, ".test.ts");
    if (!names.includes(test)) problems.push(`**Tests**: \`${f}\` changed without \`${test}\`. Logic in \`src/lib\` ships with a test.`);
  }

  const list = problems.filter(Boolean);
  if (!list.length) {
    await L.deleteComment(github, repo, pr.number, "hygiene");
    core.info("PR hygiene: all good");
    return;
  }
  await L.upsertComment(
    github,
    repo,
    pr.number,
    "hygiene",
    ["### Pull request checklist", "", "A few things to fix before this can be merged:", "", ...list.map((p) => `- [ ] ${p}`), "", "_This comment updates itself when you edit the PR._"].join("\n"),
  );
};

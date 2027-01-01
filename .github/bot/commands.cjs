// Comment commands.
// Anyone, on an issue: "/assign" (or "can I work on this?") and "/unassign".
// Maintainers (owner, members, collaborators), on issues and PRs:
//   /merge  /review  /hold  /unhold  /lgtm  /close [reason]  /reopen
//   /label a, b  /unlabel a, b  /assign @user  /unassign @user
const L = require("./lib.cjs");
const { tryMerge } = require("./automerge.cjs");

const MAINTAINER = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

async function react(github, repo, comment_id, content) {
  await github.rest.reactions.createForIssueComment({ ...repo, comment_id, content }).catch(() => {});
}

async function openAssignmentsOf(github, repo, login) {
  const issues = await github.paginate(github.rest.issues.listForRepo, { ...repo, state: "open", assignee: login, per_page: 100 });
  return issues.filter((i) => !i.pull_request);
}

function labelQueryValue(name) {
  return /\s/.test(name) ? `%22${encodeURIComponent(name)}%22` : encodeURIComponent(name);
}

async function selfAssign(github, core, repo, issue, login, config) {
  const blocker = L.assignBlocker(issue, config, login);
  const assignees = (issue.assignees || []).map((a) => (typeof a === "string" ? a : a.login));
  const issuesUrl = `https://github.com/${repo.owner}/${repo.repo}/issues?q=is%3Aissue+is%3Aopen`;
  switch (blocker) {
    case "closed":
      return null;
    case "guide": {
      const excludeGuide = config?.labels?.guide ? `+-label%3A${labelQueryValue(config.labels.guide)}` : "";
      const swocLabel = config?.swoc?.label;
      const gfiLink = `[unassigned good first issues](${issuesUrl}+label%3A%22good+first+issue%22${excludeGuide}+no%3Aassignee)`;
      const swocLink = swocLabel
        ? `[unassigned \`${swocLabel}\` issues](${issuesUrl}+label%3A${labelQueryValue(swocLabel)}${excludeGuide}+no%3Aassignee)`
        : null;
      const pointer = swocLink ? `${swocLink} or ${gfiLink}` : gfiLink;
      return `Thanks for stopping by, @${login}! This is a guide issue, not a task to assign. To pick something up, browse the ${pointer} and comment \`/assign\` on one that's free.`;
    }
    case "already-assigned-to-user":
      return `@${login} this issue is already assigned to you. Go for it!`;
    case "assigned":
      return `Thanks for your interest, @${login}! This issue is already assigned to @${assignees.join(", @")}. If there's no activity for ${config.assignment.unassignDays} days it will be freed up. Meanwhile, here are other [unassigned good first issues](${issuesUrl}+label%3A%22good+first+issue%22+no%3Aassignee).`;
    case "not-ready":
      return `@${login} this issue isn't ready to be worked on yet (it needs more details or a decision). A maintainer will follow up.`;
  }
  const mine = await openAssignmentsOf(github, repo, login);
  if (mine.length >= config.assignment.maxOpenPerUser) {
    return `@${login} you already have ${mine.length} open assigned issue${mine.length === 1 ? "" : "s"} (${mine.map((i) => `#${i.number}`).join(", ")}). Please finish or unassign one (\`/unassign\` on that issue) before taking another.`;
  }
  await github.rest.issues.addAssignees({ ...repo, issue_number: issue.number, assignees: [login] });
  core.info(`Assigned #${issue.number} to ${login}`);
  return [
    `🙌 Assigned to you, @${login}!`,
    "",
    `- Open a pull request (a draft is fine) within **${config.assignment.reminderDays} days**. I'll check in after that, and free the issue up after ${config.assignment.unassignDays} days without activity.`,
    "- Put `Closes #" + issue.number + "` in the PR description and run `npm run check` before pushing.",
    "- Need more time or stuck? Just comment here. Changed your mind? Comment `/unassign`.",
    "",
    "Setup and conventions are in [CONTRIBUTING.md](https://github.com/" + repo.owner + "/" + repo.repo + "/blob/main/CONTRIBUTING.md).",
  ].join("\n");
}

module.exports = async ({ github, context, core }) => {
  const config = L.loadConfig();
  const repo = context.repo;
  const { comment, issue } = context.payload;
  if (!comment || comment.user.type === "Bot") return;
  // The bot's own comments (posted with the owner's token) are never commands.
  if (/<!-- gitbuddy-bot:/.test(comment.body || "")) return;
  const login = comment.user.login;
  const isPR = Boolean(issue.pull_request);
  const maintainer = MAINTAINER.has(comment.author_association);
  const cmd = L.parseCommand(comment.body);
  const say = (body) => L.comment(github, repo, issue.number, body, "reply");

  // Contributor commands on issues.
  if (!isPR && (!cmd || ((cmd.name === "assign" || cmd.name === "unassign") && !cmd.args))) {
    if (cmd?.name === "unassign") {
      if ((issue.assignees || []).some((a) => a.login === login)) {
        await github.rest.issues.removeAssignees({ ...repo, issue_number: issue.number, assignees: [login] });
        await react(github, repo, comment.id, "+1");
        await say(`Unassigned @${login}. Thanks for letting us know! This issue is open for someone else now.`);
      }
      return;
    }
    if (cmd?.name === "assign" || (!cmd && L.isAssignRequest(comment.body) && login !== config.owner)) {
      const reply = await selfAssign(github, core, repo, issue, login, config);
      if (reply) {
        await react(github, repo, comment.id, "rocket");
        await say(reply);
      }
      return;
    }
  }

  if (!cmd || !maintainer) return;
  await L.ensureBotLabels(github, repo, config);
  const n = issue.number;
  await react(github, repo, comment.id, "eyes");

  switch (cmd.name) {
    case "merge": {
      if (!isPR) return say("`/merge` only works on pull requests.");
      await github.rest.issues.addLabels({ ...repo, issue_number: n, labels: [config.labels.readyToMerge] });
      await L.removeLabel(github, repo, n, config.labels.doNotMerge);
      const r = await tryMerge(github, core, repo, n, { ownerApproved: true, force: true });
      if (!r.merged) await say(`Marked \`${config.labels.readyToMerge}\`. I'll merge it automatically once it's ready: ${r.why}.`);
      return;
    }
    case "lgtm":
      if (!isPR) return;
      await github.rest.issues.addLabels({ ...repo, issue_number: n, labels: [config.labels.readyToMerge] });
      return;
    case "hold":
      await github.rest.issues.addLabels({ ...repo, issue_number: n, labels: [config.labels.doNotMerge] });
      await L.removeLabel(github, repo, n, config.labels.readyToMerge);
      return;
    case "unhold":
      await L.removeLabel(github, repo, n, config.labels.doNotMerge);
      return;
    case "review": {
      if (!isPR) return say("`/review` only works on pull requests.");
      await github.rest.actions.createWorkflowDispatch({ ...repo, workflow_id: "bot-pr.yml", ref: context.payload.repository.default_branch, inputs: { pr_number: String(n) } });
      return;
    }
    case "close":
      if (cmd.args) await say(cmd.args);
      await github.rest.issues.update({ ...repo, issue_number: n, state: "closed", ...(isPR ? {} : { state_reason: "not_planned" }) });
      return;
    case "reopen":
      await github.rest.issues.update({ ...repo, issue_number: n, state: "open" });
      return;
    case "label": {
      const existing = await L.repoLabelNames(github, repo);
      const labels = L.splitList(cmd.args).filter((l) => existing.has(l));
      if (labels.length) await github.rest.issues.addLabels({ ...repo, issue_number: n, labels });
      return;
    }
    case "unlabel":
      for (const l of L.splitList(cmd.args)) await L.removeLabel(github, repo, n, l);
      return;
    case "assign":
    case "unassign": {
      const users = cmd.args.split(/[\s,]+/).map((u) => u.replace(/^@/, "")).filter(Boolean);
      if (!users.length) users.push(login);
      const fn = cmd.name === "assign" ? "addAssignees" : "removeAssignees";
      await github.rest.issues[fn]({ ...repo, issue_number: n, assignees: users });
      return;
    }
  }
};
module.exports.selfAssign = selfAssign;
